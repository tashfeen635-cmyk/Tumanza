import path from 'path';

export function getUploadsDir(): string {
  const configured = process.env.UPLOAD_DIR;
  return configured ? path.resolve(configured) : path.join(process.cwd(), 'public', 'uploads');
}
