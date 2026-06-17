import TerminalApp from '@/components/TerminalApp';

export const metadata = {
  title: 'The Turing Interrogation',
  description: 'Determine if you are talking to a human or an AI. June Solstice Game Jam.',
};

export default function Home() {
  return (
    <main className="flex-1 flex flex-col crt">
      <TerminalApp />
    </main>
  );
}
