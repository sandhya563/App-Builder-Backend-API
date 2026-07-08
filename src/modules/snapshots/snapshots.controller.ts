import {
  Controller,
  Get,
  Post,
  Param,
  UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { SnapshotsService } from './snapshots.service';
import { FirebaseAuthGuard } from '../../common/guards/firebase-auth.guard';
import {
  CurrentUser,
  AuthUser,
} from '../../common/decorators/current-user.decorator';
import { ResponseHelper } from '../../common/helpers/response.helper';

@ApiTags('Snapshots')
@ApiBearerAuth()
@UseGuards(FirebaseAuthGuard)
@Controller('projects/:projectId/snapshots')
export class SnapshotsController {
  constructor(private snapshotsService: SnapshotsService) {}

  @Get()
  @ApiOperation({ summary: 'List all snapshots for a project' })
  async list(
    @Param('projectId') projectId: string,
    @CurrentUser() user: AuthUser,
  ) {
    const snapshots = await this.snapshotsService.list(projectId, user.uid);
    return ResponseHelper.success(snapshots);
  }

  @Post()
  @ApiOperation({ summary: 'Create a manual snapshot' })
  async create(
    @Param('projectId') projectId: string,
    @CurrentUser() user: AuthUser,
  ) {
    const snapshot = await this.snapshotsService.create(projectId, user.uid);
    return ResponseHelper.success(
      { id: snapshot.id, createdAt: snapshot.createdAt },
      'Snapshot created',
    );
  }

  @Post(':snapshotId/restore')
  @ApiOperation({ summary: 'Restore a snapshot' })
  async restore(
    @Param('projectId') projectId: string,
    @Param('snapshotId') snapshotId: string,
    @CurrentUser() user: AuthUser,
  ) {
    await this.snapshotsService.restore(snapshotId, projectId, user.uid);
    return ResponseHelper.success(null, 'Snapshot restored');
  }

  @Get(':snapshotId/diff')
  @ApiOperation({ summary: 'Get diff between a snapshot and current project state' })
  async diff(
    @Param('projectId') projectId: string,
    @Param('snapshotId') snapshotId: string,
    @CurrentUser() user: AuthUser,
  ) {
    const diffs = await this.snapshotsService.getDiff(
      snapshotId,
      projectId,
      user.uid,
    );
    return ResponseHelper.success(diffs);
  }
}
