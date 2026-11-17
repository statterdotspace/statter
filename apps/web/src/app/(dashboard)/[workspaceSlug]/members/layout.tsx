import { MemberSelectionProvider } from '@/features/workspace/member-selection/member-selection';
import { MemberSelectionBar } from '@/features/workspace/member-selection/member-selection-bar';

export default function MembersLayout({ children }: { children: React.ReactNode }) {
  return (
    <MemberSelectionProvider>
      <div className="relative flex h-full min-w-0 flex-col overflow-hidden [&>main]:pb-28">
        {children}
        <MemberSelectionBar />
      </div>
    </MemberSelectionProvider>
  );
}
