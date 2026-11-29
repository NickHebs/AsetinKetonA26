import { Redirect } from 'expo-router';

/** L'application s'ouvre toujours sur la carte. */
export default function Index() {
  return <Redirect href="/map" />;
}
