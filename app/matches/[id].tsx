import { dataMode } from '../../src/data/repository';
import { RecordedScreen } from '../../src/features/recordings/RecordedScreen';
import { useLocalSearchParams } from 'expo-router';
import MatchScreen from '../../src/features/matches/MatchScreen';
export default function MatchRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  if (dataMode === 'bff') return <RecordedScreen key={id} kind="match" id={id} live />;
  return <MatchScreen key={id} id={id} />;
}
