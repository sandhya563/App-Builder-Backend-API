import { Module, forwardRef } from '@nestjs/common';
import { FilesController } from './files.controller';
import { FilesService } from './files.service';
import { ProjectsModule } from '../projects/projects.module';
import { SnapshotsModule } from '../snapshots/snapshots.module';

@Module({
  imports: [ProjectsModule, forwardRef(() => SnapshotsModule)],
  controllers: [FilesController],
  providers: [FilesService],
  exports: [FilesService],
})
export class FilesModule {}
