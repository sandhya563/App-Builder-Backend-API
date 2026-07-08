import { Injectable, NotFoundException, Inject, forwardRef } from '@nestjs/common';
import { FirebaseService } from '../../core/database/firebase.service';
import { ProjectsService } from '../projects/projects.service';
import { FilesService } from '../files/files.service';
import { v4 as uuidv4 } from 'uuid';
import * as Diff from 'diff';

export interface Snapshot {
  id: string;
  projectId: string;
  userId: string;
  files: Array<{ path: string; content: string }>;
  createdAt: string;
}

export interface FileDiff {
  path: string;
  status: 'added' | 'modified' | 'deleted';
  patch: string;
}

@Injectable()
export class SnapshotsService {
  constructor(
    private firebaseService: FirebaseService,
    private projectsService: ProjectsService,
    @Inject(forwardRef(() => FilesService))
    private filesService: FilesService,
  ) {}

  async create(projectId: string, userId: string): Promise<Snapshot> {
    await this.projectsService.findOne(projectId, userId);

    // Get all current project files
    const files = await this.filesService.getAllFiles(projectId);

    const snapshot: Snapshot = {
      id: uuidv4(),
      projectId,
      userId,
      files: files.map((f) => ({ path: f.path, content: f.content })),
      createdAt: new Date().toISOString(),
    };

    await this.firebaseService.firestore
      .collection('snapshots')
      .doc(snapshot.id)
      .set(snapshot);

    return snapshot;
  }

  async list(projectId: string, userId: string): Promise<Omit<Snapshot, 'files'>[]> {
    await this.projectsService.findOne(projectId, userId);

    const querySnapshot = await this.firebaseService.firestore
      .collection('snapshots')
      .where('projectId', '==', projectId)
      .get();

    const results = querySnapshot.docs.map((doc) => {
      const data = doc.data();
      return {
        id: data.id,
        projectId: data.projectId,
        userId: data.userId,
        createdAt: data.createdAt,
        fileCount: data.files?.length || 0,
      };
    }) as any;

    return results.sort(
      (a: any, b: any) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );
  }

  async restore(
    snapshotId: string,
    projectId: string,
    userId: string,
  ): Promise<void> {
    await this.projectsService.findOne(projectId, userId);

    const doc = await this.firebaseService.firestore
      .collection('snapshots')
      .doc(snapshotId)
      .get();

    if (!doc.exists) {
      throw new NotFoundException('Snapshot not found');
    }

    const snapshot = doc.data() as Snapshot;

    if (snapshot.projectId !== projectId) {
      throw new NotFoundException('Snapshot not found for this project');
    }

    // Delete all current files for the project
    const currentFiles = await this.firebaseService.firestore
      .collection('files')
      .where('projectId', '==', projectId)
      .get();

    const batch = this.firebaseService.firestore.batch();
    currentFiles.docs.forEach((doc) => batch.delete(doc.ref));
    await batch.commit();

    // Restore files from snapshot
    for (const file of snapshot.files) {
      await this.filesService.saveFile(projectId, userId, {
        path: file.path,
        content: file.content,
      });
    }

    // Update project file list
    await this.firebaseService.firestore
      .collection('projects')
      .doc(projectId)
      .update({
        files: snapshot.files.map((f) => f.path),
        updatedAt: new Date().toISOString(),
      });
  }

  async getDiff(
    snapshotId: string,
    projectId: string,
    userId: string,
  ): Promise<FileDiff[]> {
    await this.projectsService.findOne(projectId, userId);

    const doc = await this.firebaseService.firestore
      .collection('snapshots')
      .doc(snapshotId)
      .get();

    if (!doc.exists) {
      throw new NotFoundException('Snapshot not found');
    }

    const snapshot = doc.data() as Snapshot;
    if (snapshot.projectId !== projectId) {
      throw new NotFoundException('Snapshot not found for this project');
    }

    // Get current project files
    const currentFiles = await this.filesService.getAllFiles(projectId);

    const snapshotFileMap = new Map<string, string>();
    for (const f of snapshot.files) {
      snapshotFileMap.set(f.path, f.content);
    }

    const currentFileMap = new Map<string, string>();
    for (const f of currentFiles) {
      currentFileMap.set(f.path, f.content);
    }

    const diffs: FileDiff[] = [];

    // Files in current state that were in the snapshot (modified or unchanged)
    for (const [path, currentContent] of currentFileMap) {
      const oldContent = snapshotFileMap.get(path);
      if (oldContent === undefined) {
        // File was added after this snapshot
        diffs.push({
          path,
          status: 'added',
          patch: Diff.createPatch(path, '', currentContent, 'snapshot', 'current'),
        });
      } else if (oldContent !== currentContent) {
        // File was modified
        diffs.push({
          path,
          status: 'modified',
          patch: Diff.createPatch(path, oldContent, currentContent, 'snapshot', 'current'),
        });
      }
    }

    // Files that were in the snapshot but not in current state (deleted)
    for (const [path, oldContent] of snapshotFileMap) {
      if (!currentFileMap.has(path)) {
        diffs.push({
          path,
          status: 'deleted',
          patch: Diff.createPatch(path, oldContent, '', 'snapshot', 'current'),
        });
      }
    }

    return diffs;
  }
}
