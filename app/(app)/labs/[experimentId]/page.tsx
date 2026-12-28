import { redirect } from 'next/navigation';

export default function LegacyLabExperimentRedirectPage({
  params,
}: {
  params: { experimentId: string };
}) {
  redirect(`/laboratory/${encodeURIComponent(params.experimentId)}`);
}
