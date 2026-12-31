import coverGirlsUrl from '@client/src/assets/newyear/cover-girls.webp';
import lanternRedUrl from '@client/src/assets/newyear/lantern-red.webp';
import lanternCloudUrl from '@client/src/assets/newyear/lantern-cloud.webp';
import lanternHangUrl from '@client/src/assets/newyear/lantern-hang.webp';
import knotRedUrl from '@client/src/assets/newyear/knot-red.webp';
import fireworkPinkUrl from '@client/src/assets/newyear/firework-pink.webp';
import fireworkDoodleUrl from '@client/src/assets/newyear/firework-doodle.webp';
import fireworkClusterUrl from '@client/src/assets/newyear/firework-cluster.webp';
import avatarBunsUrl from '@client/src/assets/newyear/avatar-buns.webp';
import avatarCheerUrl from '@client/src/assets/newyear/avatar-cheer.webp';
import avatarPlumUrl from '@client/src/assets/newyear/avatar-plum.webp';
import avatarKimonoUrl from '@client/src/assets/newyear/avatar-kimono.webp';
import avatarYingchunUrl from '@client/src/assets/newyear/avatar-yingchun.webp';
import role1Url from '@client/src/assets/newyear/role-1.webp';
import role2Url from '@client/src/assets/newyear/role-2.webp';
import role3Url from '@client/src/assets/newyear/role-3.webp';
import role4Url from '@client/src/assets/newyear/role-4.webp';
import role5Url from '@client/src/assets/newyear/role-5.webp';
import role6Url from '@client/src/assets/newyear/role-6.webp';

export const NY_ART = {
  coverGirls: coverGirlsUrl,
  lanternRed: lanternRedUrl,
  lanternCloud: lanternCloudUrl,
  lanternHang: lanternHangUrl,
  knotRed: knotRedUrl,
  fireworkPink: fireworkPinkUrl,
  fireworkDoodle: fireworkDoodleUrl,
  fireworkCluster: fireworkClusterUrl,
  avatarBuns: avatarBunsUrl,
  avatarCheer: avatarCheerUrl,
  avatarPlum: avatarPlumUrl,
  avatarKimono: avatarKimonoUrl,
  avatarYingchun: avatarYingchunUrl,
} as const;

export const NY_ROLE_IMAGES = [
  role1Url,
  role2Url,
  role3Url,
  role4Url,
  role5Url,
  role6Url,
] as const;

export type NyArtKey = keyof typeof NY_ART;
