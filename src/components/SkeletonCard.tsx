export function SkeletonCard() {
  return (
    <div className="flex flex-col border border-[#E6DFD3] bg-[#FAF8F5] animate-pulse">
      <div className="aspect-[3/4] w-full bg-[#ECE5D9]" />
      <div className="p-5 space-y-3">
        <div className="h-3 w-1/3 bg-[#E6DFD3]" />
        <div className="h-5 w-4/5 bg-[#E6DFD3]" />
        <div className="h-3.5 w-1/2 bg-[#ECE5D9]" />
        <div className="pt-3 border-t border-[#ECE5D9] flex items-center justify-between">
          <div className="h-5 w-20 bg-[#E6DFD3]" />
          <div className="h-8 w-24 bg-[#E6DFD3]" />
        </div>
      </div>
    </div>
  );
}
