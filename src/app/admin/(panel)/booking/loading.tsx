import { ListBone, Loading, TitleBone } from "../../skeleton";

export default function PageLoading() {
  return <Loading label="booking"><TitleBone /><ListBone rows={3} /></Loading>;
}
