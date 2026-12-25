import { Button } from './index.jsx';
import { cn } from '../../utils/format.js';

// In place of something that couldn't be loaded, so it never looks as if there
// was nothing to load. `page`: it stands for the whole page.
export default function LoadFailed({ title, onRetry, page = false }) {
  const Title = page ? 'h1' : 'p';
  return (
    <div
      role="alert"
      className={cn('flex flex-col items-center text-center', page ? 'container-site py-24' : 'h-full justify-center py-16')}
    >
      <Title className={cn('font-display', page ? 'text-h2 font-bold' : 'text-h3')}>{title}</Title>
      <p className="mt-2 text-sm text-muted">Check your connection and try again.</p>
      <Button className="mt-5" onClick={onRetry}>Try again</Button>
    </div>
  );
}
