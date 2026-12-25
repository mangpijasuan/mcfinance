# Questions for counsel: MC Points, membership accrual and the proposed MCC coin

Status: **questions to ask, not legal advice and not conclusions.** The club asks a lawyer experienced in US securities, payments and nonprofit/cooperative law (and a tax adviser) these questions before any decision about a token. Per [decision D-24](16-decision-log.md), no token issuance, trading, conversion or promised return is authorized until the answers are in writing and the founder approves separately.

## How to use this page

1. Fill in the facts sheet (section 1) so counsel starts from the same picture. Fields marked **[CONFIRM]** are things only the club knows.
2. Send counsel this page, the facts sheet and the documents in section 3.
3. Ask for **written** answers, a list of anything counsel needs to see in the code or the rules, and an estimate of cost and time.
4. Record the answers in the decision log. A "no" on any item below is useful: it tells us what not to build.

## 1. Facts sheet (what the club is and does)

| | |
|---|---|
| Legal form and state of the club | [CONFIRM: entity type, state, date formed, tax status] |
| Members | about 211 members (December 2026); [CONFIRM: all in the US? any living abroad?] |
| Contributions | members contribute monthly (most $20; a few higher), recorded with numbered receipts |
| Member loans | the club makes **interest-free** loans to members, within rules set by the board (eligibility, limits, a co-signer rule under consideration); [CONFIRM: whether the club or counsel has already confirmed these are lawful in the state] |
| How money moves | Zelle, bank transfer and (planned) card/bank payments through Stripe; a QuickBooks company for the books |
| Records | an app run by the club with maker/checker approvals and an append-only audit log |
| **MC Points (built, switched off)** | non-transferable internal points; officers award for participation; each entry needs two people; no cash value; no conversion |
| **Membership accrual (built, switched off)** | up to 1,000,000 internal points per member over ten years of verified active membership; paused while inactive; up to 75,000 enrolments |
| **MCC (proposed, not built)** | a token with a **100,000,000,000 maximum supply**: membership 75B, liquidity 10B, community 5B, ecosystem 3B, "Earn" reserve 2B, treasury 5B; "a ceiling, not circulating supply" |
| **MCC Earn (proposed; simulator only)** | members who bought MCC on a DEX could lock it for 3 to 36 months and receive MCC rewards at fixed simple annual rates of 2% to 15%, paid from a 2B reserve |
| **Liquidity (proposed)** | the club would provide the first trading pool from the liquidity allocation, using club-owned tokens, not member money (illustration: 10M MCC and $1,000) |
| Code status | a contract lab that runs only on a local test chain; nothing deployed anywhere; no wallets |

## 2. Questions

Each question says why it matters. "Decision needed" is what the club must be able to answer afterwards.

### A. The club and what it already does
1. **Is the club, as organized, allowed to do what it does today** (collect contributions, lend interest-free to members, hold member funds)? Which state or federal rules apply (lending licences, deposit-taking, unregistered investment pools, nonprofit or cooperative law)? *Decision needed:* anything to fix in the club's rules before adding points or tokens.
2. **Do the club's written rules allow points and a token?** Do they need an amendment, a membership vote, or both, and what wording?
3. **Who is liable if something goes wrong** (officers, the board, members)? Is insurance needed or available?

### B. MC Points (internal, non-transferable, no cash value)
4. **Is a points programme for participation a "loyalty" or reward programme with any regulatory rules** (gaming or sweepstakes rules where redemption has value, consumer-protection rules, state rules on gift or stored-value programmes)? *Decision needed:* conditions for offering points safely.
5. **Tax:** do benefits received by members for points create income for the member or reporting for the club? At what value?
6. **Accounting:** how should outstanding points be treated on the club's books (liability, deferred revenue, nothing)? *Decision needed:* what the accountant must record each quarter.
7. **Terms:** what must the member-facing terms say (no cash value, club may change or end the programme, treatment on leaving the club, no transfer)? Is it fair to say the club may withdraw unredeemed points?

### C. Ten-year membership accrual
8. **Is a promise of up to 1,000,000 points over ten years a promise of something of value** that could later be treated as owed? How should it be worded so it is a recognition scheme the board may change, and not a contractual entitlement?
9. **What happens when a member leaves, is expelled, dies, or is inactive** (the app pauses accrual while inactive)? Are the forfeiture and inheritance terms lawful and fair?
10. **Fairness:** is it a problem that the earliest members (verified from history) start with large balances immediately? Any member-equality or fiduciary issue for the board?

### D. The token itself (MCC)
11. **Would MCC, as proposed, be a security, a commodity, neither, or "depends"?** What are the facts that decide it (who gets it, in return for what, expectations of profit, the club's efforts)? Does giving it free as a reward for membership change the answer? *Decision needed:* yes, no or conditions, in writing.
12. **Who is the issuer and what registration, exemption, notice or disclosure applies** (federal and state)? What if members outside the US receive it?
13. **Money transmission and licences:** would issuing, distributing, redeeming or providing liquidity require a money-transmitter licence or any state registration? What about the club "operating" a DEX pool?
14. **AML, sanctions and identity:** what checks does the club need on recipients and on wallets, and what records must it keep?
15. **Tax for members and the club** when MCC is received, held, sold or locked: what must the club report, to whom, at what values?
16. **Name and trademark:** are "MCC", "MCT" and "Millionaires Club" clear to use? (The repository says name clearance has not been done.)

### E. MCC Earn (fixed rewards for locking tokens)
17. **Does paying fixed annual rates of 2% to 15% for locking tokens look like an investment contract, a deposit, or a loan?** If yes, can it be offered at all? Can it be designed so it is not (for example, no fixed rate, no pooled use of locked tokens, no marketing of returns)? *This is the highest-risk item: we expect counsel may say to remove it.*
18. **The "DEX-only eligibility" rule** (only tokens bought on a DEX can be locked; transfers and gifts don't qualify): is restricting rewards to purchasers a problem, and is giving rewards to buyers a way of promoting a trading market?
19. **Disclosures and limits:** if any version is allowed, what must members be told, and should purchase amounts or participation be capped?

### F. Liquidity and trading
20. **Is the club providing liquidity from its own allocation lawful and safe?** Concerns: market manipulation, price statements (the illustration implies a "$10M fully diluted valuation"), conflicts of interest for officers who hold tokens, trading by insiders.
21. **Who may hold the club's tokens and keys,** and what controls does counsel expect (multisignature, two officers, board approval, an independent custodian)?

### G. Operations, privacy and risk
22. **Privacy:** wallet addresses linked to members: are they personal data, and what consent, retention and security rules apply, including for members abroad?
23. **Custody:** if members use their own wallets, what is the club's responsibility when keys are lost or phished? Must we warn, disclaim, or not support recovery?
24. **Incident plan:** what must the club do (and tell whom) after a security incident, a bug in a contract, or a wrongful issuance? Is a contract audit and bug bounty expected before launch?
25. **Records and audits:** what must be kept, for how long, and what audits does counsel recommend (financial, smart-contract, legal)?

### H. What the club says in public
26. **The website and app wording:** the home page has a "proposed roadmap" block that names MCC and says terms are undecided. Is that wording safe as it stands, or should it come down until a decision? What disclaimers are needed on the app's rewards screens and in emails?
27. **Marketing rules:** what may officers say or share on social media and in meetings about MCC? Any rules for statements about price, returns or timing?

### I. Process and cost
28. **Order of work:** what should the club do first (rules amendment, member vote, entity changes), and what can wait?
29. **What would make this a "no-go"** (facts that make a token unlawful or too risky for a small club), so we can stop early?
30. **Scope, timing and fees** for answering these questions, and for reviewing the contract design later (a separate engagement).

## 3. Documents to send with this page

- [06 Web3 and MCC](06-web3-and-mcc.md): the feasibility study and options
- [14 Member rewards roadmap](14-member-rewards-roadmap.md) and the [benefit catalogue template](17-benefit-catalogue.md)
- [15 MCC tokenomics v1](15-mcc-tokenomics-v1.md): the allocation, the Earn terms and the proposed liquidity example
- [16 Decision log](16-decision-log.md): what is and is not authorized
- [09 Compliance matrix](09-compliance-matrix.md)
- `docs/operations/rewards-pilot.md` and `web3/mcc-lab/README.md`: what is built and what each flag does

## 4. What the club commits to while it waits

- No MCC issuance, trading, conversion, wallet withdrawal or liquidity, anywhere.
- No public statement that points can become money or a token.
- The points and accrual features stay off for members until the benefit catalogue is approved and counsel has read the member-facing wording.
