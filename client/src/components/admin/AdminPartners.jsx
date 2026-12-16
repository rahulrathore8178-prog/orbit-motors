import { useState } from 'react'
import AdminLeaves from './AdminLeaves'
import AdminOnWork from './AdminOnWork'
import AdminShiftRequests from './AdminShiftRequests'
import AdminWithdrawals from './AdminWithdrawals'
import PartnerList from './PartnerList'
import { SubTabs } from './AdminUI'

export default function AdminPartners({ stats, onChange }) {
    const [tab, setTab] = useState('partners')
    return (
        <div className="space-y-5">
            <SubTabs
                label="Manage partners"
                value={tab}
                onChange={setTab}
                tabs={[
                    ['partners', 'Partners'],
                    ['work', 'On work'],
                    ['leaves', 'Leave applications'],
                    ['shifts', 'Shift timings', stats?.shiftRequests ?? 0],
                    ['payouts', 'Payouts', stats?.withdrawals ?? 0],
                ]}
            />
            {tab === 'partners' && <PartnerList />}
            {tab === 'work' && <AdminOnWork />}
            {tab === 'leaves' && <AdminLeaves onChange={onChange} />}
            {tab === 'shifts' && <AdminShiftRequests onChange={onChange} />}
            {tab === 'payouts' && <AdminWithdrawals onChange={onChange} />}
        </div>
    )
}