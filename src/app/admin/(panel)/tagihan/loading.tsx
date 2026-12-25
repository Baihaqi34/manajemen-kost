import { Bone, ListBone, Loading, TitleBone } from "../../skeleton";

export default function PageLoading() {
  return <Loading label="tagihan"><TitleBone /><Bone className="h-28 w-full" /><ListBone rows={3} /><ListBone rows={3} /></Loading>;
}
