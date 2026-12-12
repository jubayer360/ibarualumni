import React, { useEffect, useState } from 'react';
import { SavedDialog } from './SavedDialog';
import { unsubscribeFromEmails } from '../../services/notifications-service';

/**
 * Handles the Unsubscribe link in notification emails: /?unsubscribe=<token>.
 * Turns notification emails off without a login, then confirms. The bell keeps
 * showing everything, and email can be turned back on from the bell's settings.
 */
export const UnsubscribeNotice: React.FC = () => {
  const [state, setState] = useState<'idle' | 'done' | 'failed'>('idle');

  useEffect(() => {
    const url = new URL(window.location.href);
    const token = url.searchParams.get('unsubscribe');
    if (!token) return;
    url.searchParams.delete('unsubscribe');
    window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);
    void unsubscribeFromEmails(token).then((ok) => setState(ok ? 'done' : 'failed'));
  }, []);

  if (state === 'idle') return null;
  return (
    <SavedDialog
      title={state === 'done' ? 'Unsubscribed' : 'Link not recognised'}
      message={state === 'done'
        ? 'You will not get notification emails any more. Everything still shows in the bell, and you can turn email back on from the bell’s settings.'
        : 'This unsubscribe link did not work. Log in and turn email off from the bell’s settings instead.'}
      autoCloseMs={0}
      onClose={() => setState('idle')}
    />
  );
};
