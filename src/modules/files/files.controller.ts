import {
  Controller,
  Get,
  Post,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation, ApiQuery } from '@nestjs/swagger';
import { FilesService } from './files.service';
import { SaveFileDto } from './dto/save-file.dto';
import { FirebaseAuthGuard } from '../../common/guards/firebase-auth.guard';
import {
  CurrentUser,
  AuthUser,
} from '../../common/decorators/current-user.decorator';
import { ResponseHelper } from '../../common/helpers/response.helper';

@ApiTags('Files')
@ApiBearerAuth()
@UseGuards(FirebaseAuthGuard)
@Controller('projects/:projectId/files')
export class FilesController {
  constructor(private filesService: FilesService) {}

  @Get()
  @ApiOperation({ summary: 'Get project file tree' })
  async getFileTree(
    @Param('projectId') projectId: string,
    @CurrentUser() user: AuthUser,
  ) {
    const files = await this.filesService.getFileTree(projectId, user.uid);
    return ResponseHelper.success(files);
  }

  @Get('content')
  @ApiOperation({ summary: 'Get file content by path' })
  @ApiQuery({ name: 'path', required: true, example: 'src/App.vue' })
  async getFile(
    @Param('projectId') projectId: string,
    @Query('path') filePath: string,
    @CurrentUser() user: AuthUser,
  ) {
    const file = await this.filesService.getFile(
      projectId,
      user.uid,
      filePath,
    );
    return ResponseHelper.success(file);
  }

  @Post()
  @ApiOperation({ summary: 'Save or update a file' })
  async saveFile(
    @Param('projectId') projectId: string,
    @CurrentUser() user: AuthUser,
    @Body() dto: SaveFileDto,
  ) {
    const file = await this.filesService.saveFile(projectId, user.uid, dto);
    return ResponseHelper.success(file, 'File saved');
  }

  @Delete()
  @ApiOperation({ summary: 'Delete a file' })
  @ApiQuery({ name: 'path', required: true })
  async deleteFile(
    @Param('projectId') projectId: string,
    @Query('path') filePath: string,
    @CurrentUser() user: AuthUser,
  ) {
    await this.filesService.deleteFile(projectId, user.uid, filePath);
    return ResponseHelper.success(null, 'File deleted');
  }
}
