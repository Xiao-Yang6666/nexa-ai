import { redirect } from 'next/navigation';

/** 在线支付渠道尚未接入，旧充值地址统一回到账单页。 */
export default function Page() {
  redirect('/billing');
}
