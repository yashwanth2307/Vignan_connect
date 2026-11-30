import { redirect } from 'next/navigation';

export default function FeeAdminRedirect() {
    redirect('/login');
}
