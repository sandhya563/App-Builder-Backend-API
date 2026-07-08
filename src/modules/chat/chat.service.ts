import { Injectable } from '@nestjs/common';
import { FirebaseService } from '../../core/database/firebase.service';
import { ProjectsService } from '../projects/projects.service';
import { FilesService } from '../files/files.service';
import { SnapshotsService } from '../snapshots/snapshots.service';
import { LlmService } from './llm.service';
import { AuthService } from '../auth/auth.service';
import { v4 as uuidv4 } from 'uuid';
import * as Diff from 'diff';
import express from 'express';

export interface ChatMessage {
  id: string;
  projectId: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
}

@Injectable()
export class ChatService {
  constructor(
    private firebaseService: FirebaseService,
    private projectsService: ProjectsService,
    private filesService: FilesService,
    private snapshotsService: SnapshotsService,
    private llmService: LlmService,
    private authService: AuthService,
  ) {}

  async getChatHistory(
    projectId: string,
    userId: string,
  ): Promise<ChatMessage[]> {
    // Verify project access
    await this.projectsService.findOne(projectId, userId);

    const snapshot = await this.firebaseService.firestore
      .collection('messages')
      .where('projectId', '==', projectId)
      .get();

    const messages = snapshot.docs.map((doc) => doc.data() as ChatMessage);
    return messages.sort(
      (a, b) =>
        new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
    );
  }

  async streamGeneration(
    projectId: string,
    userId: string,
    message: string,
    res: express.Response,
  ): Promise<void> {
    // Verify project access
    const project = await this.projectsService.findOne(projectId, userId);

    // Set up SSE headers
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders();

    // Save user message
    const userMessage: ChatMessage = {
      id: uuidv4(),
      projectId,
      role: 'user',
      content: message,
      createdAt: new Date().toISOString(),
    };

    await this.firebaseService.firestore
      .collection('messages')
      .doc(userMessage.id)
      .set(userMessage);

    // Get chat history for context
    const history = await this.getChatHistory(projectId, userId);

    // Fetch existing project files for iterative refinement
    const existingFiles = await this.filesService.getAllFiles(projectId);
    const existingFilesForPrompt = existingFiles.map((f) => ({
      path: f.path,
      content: f.content,
    }));
    const existingPaths = existingFiles.map((f) => f.path);

    // Build a map of old content for diff computation
    const oldContentMap = new Map<string, string>();
    for (const file of existingFiles) {
      oldContentMap.set(file.path, file.content);
    }

    // Build system prompt with HighLevel context + existing files
    const systemPrompt = this.llmService.buildSystemPrompt(
      project.locationId,
      existingFilesForPrompt.length > 0 ? existingFilesForPrompt : undefined,
    );

    // Stream LLM response
    let fullContent = '';
    try {
      const chatHistory = history.slice(-10).map((msg) => ({
        role: msg.role,
        content: msg.content,
      }));

      for await (const event of this.llmService.streamGeneration(
        message,
        systemPrompt,
        chatHistory,
      )) {
        if (event.type === 'token') {
          fullContent += event.content;
          this.sendSSE(res, 'token', { content: event.content });
        } else if (event.type === 'done') {
          // Parse file operations from the complete response
          const fileOps = this.llmService.parseFileOperations(
            fullContent,
            existingPaths,
          );

          if (fileOps.length > 0) {
            // Create snapshot before applying changes
            await this.snapshotsService.create(projectId, userId);

            // Apply file operations and compute diffs
            const diffs: Array<{
              path: string;
              operation: string;
              patch: string;
            }> = [];

            for (const op of fileOps) {
              const oldContent = oldContentMap.get(op.path) || '';
              const patch = Diff.createPatch(
                op.path,
                oldContent,
                op.content,
                'before',
                'after',
              );

              diffs.push({
                path: op.path,
                operation: op.operation,
                patch,
              });

              await this.filesService.saveFile(projectId, userId, {
                path: op.path,
                content: op.content,
              });
              this.sendSSE(res, 'file', {
                path: op.path,
                operation: op.operation,
              });
            }

            // Send diff data for the frontend diff viewer
            this.sendSSE(res, 'diffs', { diffs });
          }

          // Save assistant message
          const assistantMessage: ChatMessage = {
            id: uuidv4(),
            projectId,
            role: 'assistant',
            content: fullContent,
            createdAt: new Date().toISOString(),
          };

          await this.firebaseService.firestore
            .collection('messages')
            .doc(assistantMessage.id)
            .set(assistantMessage);

          this.sendSSE(res, 'complete', {
            files: fileOps.map((f) => f.path),
          });
        }
      }
    } catch (error) {
      let errorMessage = 'Generation failed';

      if (error instanceof Error) {
        // Handle Anthropic API model not found error
        if (
          error.message.includes('not_found_error') ||
          (error as any)?.status === 404
        ) {
          errorMessage =
            'The AI model is currently unavailable. Please try again later or contact support.';
        } else {
          errorMessage = error.message;
        }
      }

      this.sendSSE(res, 'error', { message: errorMessage });
    } finally {
      res.end();
    }
  }

  private sendSSE(
    res: express.Response,
    event: string,
    data: Record<string, unknown>,
  ): void {
    res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  }
}
