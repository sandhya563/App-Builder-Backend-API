import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { ProjectsService } from './projects.service';
import { CreateProjectDto } from './dto/create-project.dto';
import { UpdateProjectDto } from './dto/update-project.dto';
import { FirebaseAuthGuard } from '../../common/guards/firebase-auth.guard';
import {
  CurrentUser,
  AuthUser,
} from '../../common/decorators/current-user.decorator';
import { ResponseHelper } from '../../common/helpers/response.helper';

@ApiTags('Projects')
@ApiBearerAuth()
@UseGuards(FirebaseAuthGuard)
@Controller('projects')
export class ProjectsController {
  constructor(private projectsService: ProjectsService) {}

  @Post()
  @ApiOperation({ summary: 'Create a new project' })
  async create(@CurrentUser() user: AuthUser, @Body() dto: CreateProjectDto) {
    const project = await this.projectsService.create(user.uid, dto);
    return ResponseHelper.success(project, 'Project created');
  }

  @Get()
  @ApiOperation({ summary: 'List all projects for current user' })
  async findAll(@CurrentUser() user: AuthUser) {
    const projects = await this.projectsService.findAll(user.uid);
    return ResponseHelper.success(projects);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a project by ID' })
  async findOne(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    const project = await this.projectsService.findOne(id, user.uid);
    return ResponseHelper.success(project);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update a project' })
  async update(
    @Param('id') id: string,
    @CurrentUser() user: AuthUser,
    @Body() dto: UpdateProjectDto,
  ) {
    const project = await this.projectsService.update(id, user.uid, dto);
    return ResponseHelper.success(project, 'Project updated');
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Soft-delete a project' })
  async remove(@Param('id') id: string, @CurrentUser() user: AuthUser) {
    await this.projectsService.softDelete(id, user.uid);
    return ResponseHelper.success(null, 'Project deleted');
  }
}
