export interface AdminNotice {
  type: 'success' | 'error';
  text: string;
}

export interface AdminCrudProps {
  adminToken: string;
  notify: (notice: AdminNotice) => void;
  onSessionExpired: () => void;
  onRefresh: () => Promise<void> | void;
}
