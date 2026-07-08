import { Module, forwardRef } from '@nestjs/common';
import { SnapshotsController } from './snapshots.controller';
import { SnapshotsService } from './snapshots.service';
import { ProjectsModule } from '../projects/projects.module';
import { FilesModule } from '../files/files.module';

@Module({
  imports: [ProjectsModule, forwardRef(() => FilesModule)],
  controllers: [SnapshotsController],
  providers: [SnapshotsService],
  exports: [SnapshotsService],
})
export class SnapshotsModule {}
