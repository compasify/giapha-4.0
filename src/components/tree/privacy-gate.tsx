'use client';

import { useState, Suspense } from 'react';
import { useLineage } from '@/hooks/use-lineages';
import { AccessCodeDialog, hasStoredAccess } from './access-code-dialog';
import { TreeView } from './tree-view';
import { Skeleton } from '@/components/ui/skeleton';

interface PrivacyGateProps {
  lineageId: number;
}

export function PrivacyGate({ lineageId }: PrivacyGateProps) {
  const { data: lineage, isLoading } = useLineage(lineageId);
  const [verifiedForLineage, setVerifiedForLineage] = useState<number | null>(
    null,
  );

  if (isLoading || !lineage) {
    return (
      <div className="-m-4 flex flex-col gap-2 p-4 md:-m-6">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-[calc(100vh-180px)] w-full" />
      </div>
    );
  }

  const hasAccess =
    lineage.privacy_level !== 2 ||
    verifiedForLineage === lineageId ||
    hasStoredAccess(lineageId);

  if (!hasAccess) {
    return (
      <AccessCodeDialog
        lineageId={lineageId}
        open={true}
        onVerified={() => setVerifiedForLineage(lineageId)}
      />
    );
  }

  return (
    <Suspense
      fallback={
        <div className="-m-4 flex flex-col gap-2 p-4 md:-m-6">
          <Skeleton className="h-10 w-64" />
          <Skeleton className="h-[calc(100vh-180px)] w-full" />
        </div>
      }
    >
      <TreeView lineageId={lineageId} />
    </Suspense>
  );
}
