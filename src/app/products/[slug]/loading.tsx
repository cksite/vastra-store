export default function ProductDetailLoading() {
  return (
    <div className="max-w-[1360px] mx-auto px-4 lg:px-8 py-6 animate-pulse">
      <div className="h-3.5 w-64 bg-gray-200 rounded-xs mb-6" />
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12">
        <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="aspect-[3/4] bg-gray-200 rounded-xs" />
          <div className="hidden sm:block aspect-[3/4] bg-gray-200 rounded-xs" />
        </div>
        <div className="lg:col-span-5 space-y-4">
          <div className="h-7 w-40 bg-gray-200 rounded-xs" />
          <div className="h-5 w-3/4 bg-gray-100 rounded-xs" />
          <div className="h-8 w-48 bg-gray-200 rounded-xs mt-4" />
          <div className="flex gap-3 pt-4">
            {Array.from({ length: 5 }).map((_, idx) => (
              <div key={idx} className="w-12 h-12 rounded-full bg-gray-200" />
            ))}
          </div>
          <div className="flex gap-3 pt-4">
            <div className="h-12 flex-1 bg-gray-300 rounded-xs" />
            <div className="h-12 w-36 bg-gray-200 rounded-xs" />
          </div>
        </div>
      </div>
    </div>
  );
}