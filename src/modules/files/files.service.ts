import { Injectable, NotFoundException } from '@nestjs/common';
import { FirebaseService } from '../../core/database/firebase.service';
import { ProjectsService } from '../projects/projects.service';
import { SaveFileDto } from './dto/save-file.dto';

export interface ProjectFile {
  id: string;
  projectId: string;
  path: string;
  content: string;
  updatedAt: string;
}

@Injectable()
export class FilesService {
  constructor(
    private firebaseService: FirebaseService,
    private projectsService: ProjectsService,
  ) {}

  async getFileTree(projectId: string, userId: string): Promise<string[]> {
    await this.projectsService.findOne(projectId, userId);

    const snapshot = await this.firebaseService.firestore
      .collection('files')
      .where('projectId', '==', projectId)
      .get();

    return snapshot.docs.map((doc) => doc.data().path as string);
  }

  async getFile(
    projectId: string,
    userId: string,
    filePath: string,
  ): Promise<ProjectFile> {
    await this.projectsService.findOne(projectId, userId);

    const snapshot = await this.firebaseService.firestore
      .collection('files')
      .where('projectId', '==', projectId)
      .where('path', '==', filePath)
      .limit(1)
      .get();

    if (snapshot.empty) {
      throw new NotFoundException(`File not found: ${filePath}`);
    }

    return snapshot.docs[0].data() as ProjectFile;
  }

  async saveFile(
    projectId: string,
    userId: string,
    dto: SaveFileDto,
  ): Promise<ProjectFile> {
    await this.projectsService.findOne(projectId, userId);

    // Check if file already exists
    const existing = await this.firebaseService.firestore
      .collection('files')
      .where('projectId', '==', projectId)
      .where('path', '==', dto.path)
      .limit(1)
      .get();

    const fileData: ProjectFile = {
      id: existing.empty ? this.generateId() : existing.docs[0].id,
      projectId,
      path: dto.path,
      content: dto.content,
      updatedAt: new Date().toISOString(),
    };

    await this.firebaseService.firestore
      .collection('files')
      .doc(fileData.id)
      .set(fileData);

    // Update project file list
    const project = await this.projectsService.findOne(projectId, userId);
    if (!project.files.includes(dto.path)) {
      await this.firebaseService.firestore
        .collection('projects')
        .doc(projectId)
        .update({
          files: [...project.files, dto.path],
          updatedAt: new Date().toISOString(),
        });
    }

    return fileData;
  }

  async getAllFiles(projectId: string): Promise<ProjectFile[]> {
    const snapshot = await this.firebaseService.firestore
      .collection('files')
      .where('projectId', '==', projectId)
      .get();

    return snapshot.docs.map((doc) => doc.data() as ProjectFile);
  }

  async deleteFile(
    projectId: string,
    userId: string,
    filePath: string,
  ): Promise<void> {
    await this.projectsService.findOne(projectId, userId);

    const snapshot = await this.firebaseService.firestore
      .collection('files')
      .where('projectId', '==', projectId)
      .where('path', '==', filePath)
      .limit(1)
      .get();

    if (!snapshot.empty) {
      await snapshot.docs[0].ref.delete();
    }
  }

  private generateId(): string {
    return this.firebaseService.firestore.collection('files').doc().id;
  }
}
