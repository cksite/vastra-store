export default function HomeLoading() {
  return (
    <div className="animate-pulse pb-12">
      <div className="h-[360px] sm:h-[430px] lg:h-[500px] w-full bg-gray-200" />
      <div className="h-10 w-full bg-gray-300" />
      <div className="max-w-[1360px] mx-auto px-4 lg:px-8 mt-12">
        <div className="h-6 w-52 bg-gray-200 rounded-xs mb-6" />
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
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