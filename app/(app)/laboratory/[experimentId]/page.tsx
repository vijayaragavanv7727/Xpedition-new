import React from 'react';
import Link from 'next/link';
import { getExperimentById } from '@/lib/labs/experimentCatalog';
import { LabWorkspace } from '@/components/labs3d/LabWorkspace';

export default function LaboratoryExperimentPage({
  params,
}: {
  params: { experimentId: string };
}) {
  const experiment = getExperimentById(params.experimentId);

  if (!experiment) {
    return (
      <div className="min-h-[80dvh] flex flex-col items-center justify-center p-6 text-center space-y-3">
        <h1 className="text-xl font-extrabold">Laboratory Experiment Not Found</h1>
        <p className="text-sm opacity-75">
          The requested experiment ID <code>{params.experimentId}</code> is not in the 100-experiment catalogue.
        </p>
        <Link
          href="/laboratory"
          className="px-4 py-2 rounded-xl bg-[#14543D] text-white text-xs font-bold"
        >
          Return to Virtual Laboratory
        </Link>
      </div>
    );
  }

  return <LabWorkspace experiment={experiment} />;
}
