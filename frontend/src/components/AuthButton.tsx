import { usePrivy } from '@privy-io/react-auth';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

export function AuthButton() {
  const { ready, authenticated, user, login, logout } = usePrivy();

  if (!ready) {
    return (
      <Button disabled variant="outline">
        Loading...
      </Button>
    );
  }

  if (!authenticated) {
    return (
      <Button onClick={login} variant="default">
        Sign In
      </Button>
    );
  }

  const displayName = user?.email?.address || 
                      user?.wallet?.address?.slice(0, 6) + '...' + user?.wallet?.address?.slice(-4) ||
                      'User';

  return (
    <div className="flex items-center gap-2">
      <Badge variant="secondary">{displayName}</Badge>
      <Button onClick={logout} variant="outline" size="sm">
        Sign Out
      </Button>
    </div>
  );
}