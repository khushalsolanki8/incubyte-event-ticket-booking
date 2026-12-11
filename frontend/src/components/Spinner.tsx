export function Spinner({
  label = 'Loading...',
  size = 'md',
}: {
  label?: string;
  size?: 'sm' | 'md' | 'lg';
}) {
  const dims =
    size === 'sm' ? 'h-4 w-4' : size === 'lg' ? 'h-10 w-10' : 'h-6 w-6';

  return (
    <div className="flex items-center justify-center gap-2 text-slate-600">
      <span
        className={`${dims} animate-spin rounded-full border-2 border-indigo-600 border-t-transparent`}
      />
      {label ? <span className="text-sm font-medium">{label}</span> : null}
    </div>
  );
}
