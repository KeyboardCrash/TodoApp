export interface AuthUser {
  id: string;
  username: string;
}

export interface PublicUser {
  id: string;
  username: string;
  createdAt: string;
}

export interface TodoDto {
  id: string;
  title: string;
  completed: boolean;
  createdAt: string;
  updatedAt: string;
}
