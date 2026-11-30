import { redirect } from 'next/navigation';

export default function LibraryAdminRedirect() {
    redirect('/login');
}
