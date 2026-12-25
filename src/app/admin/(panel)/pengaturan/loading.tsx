import { Bone, Loading, TitleBone } from "../../skeleton";

const Group = ({ fields }: { fields: number }) => (
  <div className="grid gap-4 rounded-lg border border-marun/15 bg-white p-4 sm:p-6 lg:grid-cols-[1fr_1.6fr] lg:gap-10">
    <div><Bone className="h-7 w-40" /><Bone className="mt-3 h-4 w-full max-w-sm" /></div>
    <div className="grid gap-4">{Array.from({ length: fields }, (_, i) => <div key={i}><Bone className="h-5 w-32" /><Bone className="mt-1.5 h-11 w-full" /></div>)}</div>
  </div>
);

export default function PageLoading() {
  return <Loading label="pengaturan"><TitleBone /><Group fields={3} /><Group fields={1} /><Group fields={1} /></Loading>;
}
