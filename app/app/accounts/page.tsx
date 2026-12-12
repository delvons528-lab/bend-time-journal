import { AccountManager } from "@/components/app/account-manager";
import { getAccountsOverview } from "@/lib/accounts/data";
import { getCurrentUser } from "@/lib/dal";
import { type TradeSearchParams, searchParamsToQuery } from "@/lib/trades/query";

export default async function AccountsPage({ searchParams }: { searchParams: Promise<TradeSearchParams> }) {
  const [accounts, user, params] = await Promise.all([getAccountsOverview(), getCurrentUser(), searchParams]);
  return <AccountManager accounts={accounts} baseCurrency={user.baseCurrency} queryString={searchParamsToQuery(params).toString()} />;
}
