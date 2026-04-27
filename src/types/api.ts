import type { Project, Deployment } from "@prisma/client";

export type ProjectListItem = Project;

export type ProjectDetail = Project & {
  deployments: Deployment[];
};

export type ListProjectsResponse = {
  projects: ProjectListItem[];
};

export type GetProjectResponse = {
  project: ProjectDetail;
};
