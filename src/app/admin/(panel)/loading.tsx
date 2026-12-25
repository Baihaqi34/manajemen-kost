import { Bone, ListBone, Loading, TitleBone } from "../skeleton";

export default function PageLoading() {
  return (
    <Loading label="ringkasan">
      <TitleBone />
      <div className="grid gap-px overflow-hidden rounded-lg border border-marun/15 bg-marun/15 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => <div key={i} className="bg-white p-4 sm:p-6"><Bone className="h-5 w-32" /><Bone className="mt-3 h-9 w-24" /><Bone className="mt-3 h-4 w-40 max-w-full" /></div>)}
      </div>
      <div className="grid gap-5 xl:grid-cols-[1.35fr_1fr]"><ListBone /><div className="rounded-lg border border-marun/15 bg-white p-6"><Bone className="h-7 w-32" /><Bone className="mt-5 h-40 w-full" /></div></div>
    </Loading>
  );
}
