import {redirect} from 'next/navigation';
import {SETTINGS_SECTIONS} from '@/components/settings/sections';

/** `/[ws]/settings` opens the first section. */
export default async function Page({params}: {params: Promise<{ws: string}>}) {
  const {ws} = await params;
  redirect(`/${ws}/settings/${SETTINGS_SECTIONS[0].id}`);
}
