type SpinnerProps = {
  size?: 'sm' | 'md' | 'lg';
  label?: string;
};

const sizes = { sm: 'w-5 h-5', md: 'w-8 h-8', lg: 'w-12 h-12' };

export function Spinner({ size = 'md', label }: SpinnerProps) {
  return (
    <div className="flex flex-col items-center gap-3">
      <div className={`${sizes[size]} rounded-full border-2 border-cyan-300 border-t-transparent animate-spin`} />
      {label ? <p className="text-sm text-slate-400">{label}</p> : null}
    </div>
  );
}
