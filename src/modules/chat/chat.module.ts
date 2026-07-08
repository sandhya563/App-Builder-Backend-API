import { Module } from '@nestjs/common';
import { ChatController } from './chat.controller';
import { ChatService } from './chat.service';
import { LlmService } from './llm.service';
import { AuthModule } from '../auth/auth.module';
import { ProjectsModule } from '../projects/projects.module';
import { FilesModule } from '../files/files.module';
import { SnapshotsModule } from '../snapshots/snapshots.module';

@Module({
  imports: [AuthModule, ProjectsModule, FilesModule, SnapshotsModule],
  controllers: [ChatController],
  providers: [ChatService, LlmService],
  exports: [ChatService],
})
export class ChatModule {}
