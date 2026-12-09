export default function ProductsLoading() {
  return (
    <div className="max-w-[1360px] mx-auto px-4 lg:px-8 py-6 animate-pulse">
      <div className="h-4 w-48 bg-gray-200 rounded-xs mb-6" />
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="hidden lg:block lg:col-span-3 space-y-5">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div key={idx} className="space-y-2 pb-4 border-b border-gray-100">
              <div className="h-4 w-28 bg-gray-200 rounded-xs" />
              <div className="h-3 w-36 bg-gray-100 rounded-xs" />
              <div className="h-3 w-32 bg-gray-100 rounded-xs" />
              <div className="h-3 w-24 bg-gray-100 rounded-xs" />
            </div>
          ))}
        </div>
        <div className="lg:col-span-9 grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-5">
          {Array.from({ length: 8 }).map((_, idx) => (
            <div key={idx} className="space-y-2.5">
              <div className="aspect-[3/4] w-full bg-gray-200 rounded-sm" />
              <div className="h-3.5 w-2/3 bg-gray-200 rounded-xs" />
              <div className="h-3 w-full bg-gray-100 rounded-xs" />
              <div className="h-3.5 w-1/2 bg-gray-200 rounded-xs" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}