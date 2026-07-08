import {
  Injectable,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { FirebaseService } from '../../core/database/firebase.service';
import { CreateProjectDto } from './dto/create-project.dto';
import { UpdateProjectDto } from './dto/update-project.dto';
import { v4 as uuidv4 } from 'uuid';

export interface Project {
  id: string;
  userId: string;
  name: string;
  description: string;
  locationId: string | null;
  files: string[];
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

@Injectable()
export class ProjectsService {
  private readonly collection = 'projects';

  constructor(private firebaseService: FirebaseService) {}

  async create(userId: string, dto: CreateProjectDto): Promise<Project> {
    // Get user's connected HighLevel location
    const userDoc = await this.firebaseService.firestore
      .collection('users')
      .doc(userId)
      .get();
    const userData = userDoc.data();
    const locationId = userData?.highlevel?.locationId || null;

    const project: Project = {
      id: uuidv4(),
      userId,
      name: dto.name,
      description: dto.description || '',
      locationId,
      files: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      deletedAt: null,
    };

    await this.firebaseService.firestore
      .collection(this.collection)
      .doc(project.id)
      .set(project);

    return project;
  }

  async findAll(userId: string): Promise<Project[]> {
    const snapshot = await this.firebaseService.firestore
      .collection(this.collection)
      .where('userId', '==', userId)
      .where('deletedAt', '==', null)
      .get();

    const projects = snapshot.docs.map((doc) => doc.data() as Project);

    // Sort in memory to avoid requiring a composite index
    return projects.sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );
  }

  async findOne(projectId: string, userId: string): Promise<Project> {
    const doc = await this.firebaseService.firestore
      .collection(this.collection)
      .doc(projectId)
      .get();

    if (!doc.exists) {
      throw new NotFoundException('Project not found');
    }

    const project = doc.data() as Project;

    if (project.userId !== userId) {
      throw new ForbiddenException('Access denied');
    }

    if (project.deletedAt) {
      throw new NotFoundException('Project not found');
    }

    return project;
  }

  async update(
    projectId: string,
    userId: string,
    dto: UpdateProjectDto,
  ): Promise<Project> {
    const project = await this.findOne(projectId, userId);

    // Filter out undefined values - Firestore doesn't accept them
    const updates: Record<string, any> = {
      updatedAt: new Date().toISOString(),
    };
    if (dto.name !== undefined) updates.name = dto.name;
    if (dto.description !== undefined) updates.description = dto.description;

    await this.firebaseService.firestore
      .collection(this.collection)
      .doc(projectId)
      .update(updates);

    return { ...project, ...updates };
  }

  async softDelete(projectId: string, userId: string): Promise<void> {
    await this.findOne(projectId, userId);

    await this.firebaseService.firestore
      .collection(this.collection)
      .doc(projectId)
      .update({
        deletedAt: new Date().toISOString(),
      });
  }
}
