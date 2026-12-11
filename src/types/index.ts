export type TaskStatus = 'pending' | 'in_progress' | 'completed' | 'cancelled';

export type TaskType = 'tarpaulin_design' | 'video_editing' | 'poster_layout' | 'social_media_content' | 'other';

export interface Employee {
  id: string;
  employee_id: string;
  full_name: string;
  branch: string;
  email: string | null;
  created_at: string;
  updated_at: string;
}

export interface Request {
  id: string;
  task_id: string;
  employee_id: string;
  task_type: TaskType;
  task_description: string;
  date_requested: string;
  target_completion_date: string;
  status: TaskStatus;
  notes: string | null;
  completion_output_path: string | null;
  completion_output_name: string | null;
  completed_at: string | null;
  completion_message: string | null;
  completion_outputs: unknown;
  facebook_post_image_url: string | null;
  dimension: string | null;
  created_at: string;
  updated_at: string;
  employee?: Employee;
}

export interface RequestWithEmployee extends Request {
  employee: Employee;
}

export const TASK_TYPE_LABELS: Record<TaskType, string> = {
  tarpaulin_design: 'Tarpaulin Design',
  video_editing: 'Photo/Documentation',
  poster_layout: 'Poster Layout',
  social_media_content: 'Facebook Post',
  other: 'Other',
};

export const STATUS_LABELS: Record<TaskStatus, string> = {
  pending: 'Pending',
  in_progress: 'In Progress',
  completed: 'Completed',
  cancelled: 'Cancelled',
};
