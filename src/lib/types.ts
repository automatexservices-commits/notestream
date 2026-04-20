export type Note = {
  id: string;
  timestamp: number; // seconds
  content: string;
  createdAt: number;
  updatedAt: number;
  isAuto?: boolean;
  title?: string;
  summary?: string;
};

export type VideoSession = {
  id: string;            // youtube video id
  url: string;
  title: string;
  thumbnail: string;
  author?: string;
  duration: number;      // seconds
  intervalMinutes: number;
  notes: Note[];
  createdAt: number;
  updatedAt: number;
};
