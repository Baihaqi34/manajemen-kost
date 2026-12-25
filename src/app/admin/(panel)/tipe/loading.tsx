import { FoldBone, ListBone, Loading, TitleBone } from "../../skeleton";

export default function PageLoading() {
  return <Loading label="tipe kamar"><TitleBone /><FoldBone /><ListBone rows={3} /></Loading>;
}
