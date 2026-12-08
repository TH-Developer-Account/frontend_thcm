import { Alert } from "../../../components/common/Alert";

// Same wording as the Fiori IT forms, with the "\n" artefacts and the
// "o+ f" typo from the SAP screen removed.
const ItPolicyNote = () => (
	<Alert
		variant="info"
		type="banner"
		title="IT security policies"
		description={
			<div className="it-request-policy">
				<p>
					<strong>Note for requester:</strong> Submitting this form confirms
					that you have read, and agree to abide by, these IT Security documents
					on the THCM enterprise portal:
				</p>
				<ol>
					<li>Acceptable Use Statement (THCM Enterprise Portal › IT › IT Form)</li>
					<li>
						Accounts Creation and Password policies (THCM Enterprise Portal › IT
						› IT Policies)
					</li>
				</ol>
				<p>
					<strong>Note for approver:</strong> By approving, you confirm the
					access requested is strictly on a "need to have" basis and consistent
					with Segregation of Duties, and that you have read the Acceptable Use
					Statement and the Accounts Creation, Account Deletion and Password
					policies.
				</p>
			</div>
		}
	/>
);

export default ItPolicyNote;
