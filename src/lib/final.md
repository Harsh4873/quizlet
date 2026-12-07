# Final exam

## Theorems

Q: 1. Every multitape TM running in time t(n) ≥ n has an equivalent single-tape TM running in time O(t^2(n)). Describe the simulation and justify its running time.
A: **Tape.** S writes M's k tapes in one row, separated by #, with a dot on the symbol under each head. Setup takes O(n). For one step of M, S sweeps to read the dotted symbols, then sweeps again to write, move the dots, and shift the rest right one cell when a head moves onto #. **Time.** After s steps the tape has O(n + s) cells, because each head gains at most one cell per step, so a step costs O(t(n)) when t(n) ≥ n. The t(n) steps cost O(n) + t(n) · O(t(n)) = O(t^2(n)). S accepts exactly when M does.

Q: 2(a). Classify {0^n 1^n : n ≥ 0} as regular, context-free but not regular, or not context-free. Prove it.
A: Context-free, not regular. A PDA pushes one symbol for each 0 and pops one for each 1, accepting when the stack is empty at the end. Equivalently, S → 0S1 or S → ε. If it were regular, pump s = 0^p 1^p. Then |xy| ≤ p forces y = 0^j for some j ≥ 1, so xy^2 z has more 0s than 1s.

Q: 2(b). Classify {a^n b^n c^n : n ≥ 0} as regular, context-free but not regular, or not context-free. Prove it.
A: Not context-free. If it were, pump s = a^p b^p c^p = uvxyz. The window vxy has length at most p, so it contains no c or it contains no a. Pumping down deletes at least one symbol and still leaves p copies of the missed letter, so the three counts differ.

Q: 2(c). Classify {w : w has an even number of 0s} as regular, context-free but not regular, or not context-free. Prove it.
A: Regular. The DFA is ({e, o}, {0, 1}, δ, e, {e}), with δ(e, 0) = o, δ(o, 0) = e, δ(e, 1) = e, and δ(o, 1) = o. The state is the parity of the 0s, and even strings end in e.

Q: 3 (verifier to NTM). Prove that a polynomial-time verifier for a language yields a nondeterministic polynomial-time decider for it.
A: V verifies A in time q, and certificates have length at most p(|w|). On w, N chooses a length ℓ ≤ p(|w|) and a string c of that length, runs V on ⟨w, c⟩, and accepts if V accepts. Some branch accepts exactly when some certificate works, hence exactly when w ∈ A. A branch takes O(p(n) + q(n + p(n))) time, which is polynomial.

Q: 3 (NTM to verifier). Prove that if a nondeterministic polynomial-time TM decides A, then A has a polynomial-time verifier.
A: N decides A in time p(n). On ⟨w, c⟩, V simulates N on w and uses c as the list of branch choices, accepting if that branch accepts. If w ∈ A, an accepting branch supplies a certificate of length O(p(n)). If w ∉ A, no branch accepts, so no certificate works. V runs one branch in polynomial time.

Q: 4. VERTEX-COVER is NP-complete. Show that SET-COVER is NP-complete. SET-COVER contains ⟨U, S, k⟩ when S is a collection of subsets of U that has a k-set cover of U.
A: **In NP.** On ⟨U, S, k, I⟩, where I lists chosen set indices, accept when I names at most k distinct valid sets and every element of U is in one of them. The certificate has polynomial length and the checks are polynomial. **NP-hard.** From ⟨G, k⟩ with G = (V, E), set U = E and let S_v be the edges that touch v. Output ⟨U, {S_v : v ∈ V}, k⟩. At most k vertices cover every edge exactly when those sets cover U. One set per vertex, and each edge listed twice, makes the reduction polynomial. So VERTEX-COVER ≤p SET-COVER.

Q: 5(a). Classify HALT_TM as decidable, Turing-recognizable but not decidable, or not Turing-recognizable. Prove it with a reduction.
A: Recognizable, not decidable. Simulate M on w and accept if that run halts. A decider for HALT_TM would decide A_TM: if M halts on w, run M and copy its answer; otherwise reject.

Q: 5(b). Classify {⟨M⟩ : M accepts 0010} as decidable, Turing-recognizable but not decidable, or not Turing-recognizable. Prove it with a reduction.
A: Recognizable, not decidable. Simulate M on 0010 and accept if it accepts. Let N ignore its input, run M on w, and accept if M accepts. Then N accepts 0010 exactly when M accepts w, so ⟨M, w⟩ ↦ ⟨N⟩ is a mapping reduction from A_TM.

Q: 5(c). Classify {⟨M, k⟩ : M accepts some string of length at most k} as decidable, Turing-recognizable but not decidable, or not Turing-recognizable. Prove it with a reduction.
A: Recognizable, not decidable. Dovetail M on all strings of length at most k and accept if one accepts. Let N ignore its input, run M on w, and accept if M accepts. Map ⟨M, w⟩ to ⟨N, 0⟩. N accepts a string of length at most 0 exactly when M accepts w, so A_TM reduces to this language.

Q: 5(d). Classify E_TM as decidable, Turing-recognizable but not decidable, or not Turing-recognizable. Prove it with a reduction.
A: Not recognizable. Let N ignore its input, run M on w, and accept if M accepts. Then L(N) = ∅ exactly when M does not accept w. The map ⟨M, w⟩ ↦ ⟨N⟩ reduces the complement of A_TM to E_TM. That complement is not recognizable, because A_TM is recognizable and undecidable, so E_TM is not recognizable.

Q: 5(e). Classify EQ_TM as decidable, Turing-recognizable but not decidable, or not Turing-recognizable. Prove it with a reduction.
A: Not recognizable. Let N ignore its input, run M on w, and accept if M accepts, and let R reject every input. Then L(N) = L(R) exactly when M does not accept w. The map ⟨M, w⟩ ↦ ⟨N, R⟩ reduces the complement of A_TM to EQ_TM, so EQ_TM is not recognizable.

Q: 6(a). True or false: a TM with finite tape memory is equivalent to a DFA.
A: True. Finite tape memory gives finitely many configurations, so the machine is a DFA.

Q: 6(b). True or false: a language that obeys the pumping lemma is regular.
A: False. The pumping lemma is necessary for regularity, not sufficient. Some nonregular languages pump.

Q: 6(c). True or false: a TM's tape memory is at most its running time.
A: True. Each step visits at most one new cell.

Q: 6(d). True or false: A ≤m B and B regular implies A is regular.
A: False. Map {0^n 1^n} to {1} by sending a member to 1 and a nonmember to 0. The target is regular and the source is not, so a mapping reduction does not preserve regularity backward.

Q: 6(e). True or false: a TM that must blank a symbol before it moves left is equivalent to a TM.
A: False. A left move erases the cell it leaves, so the tape acts like a stack. That model is weaker than a TM.

Q: 6(f). True or false: a finite language can be nonregular.
A: False. An NFA with one path per string recognizes every finite language.

Q: 6(g). True or false: a TM has finitely many states.
A: True. The state set Q is finite.

Q: 6(h). True or false: every language has a TM.
A: False. TMs are countable and the set of all languages is not.

Q: 6(i). True or false: regular languages are closed under union.
A: True. On the product DFA, accept when either component accepts.

Q: 6(j). True or false: a TM has no state diagram because its memory is infinite.
A: False. The diagram is the finite control. The tape is not drawn as states.

Q: 6(k). True or false: A ≤m B and B decidable implies A is decidable.
A: True. Compute f(w) and run the decider for B on f(w).

Q: 6(l). True or false: context-free languages are closed under intersection.
A: False. {a^n b^n c^m} and {a^m b^n c^n} are context-free, but their intersection is {a^n b^n c^n}, which is not.

Q: 7(a). Does there exist a recognizable language whose complement is not recognizable?
A: Yes. A_TM is recognizable and undecidable, so its complement is not recognizable.

Q: 7(b). Does there exist a context-free language whose complement is not context-free?
A: Yes. The complement of {a^n b^n c^n} is context-free: strings outside a∗b∗c∗ form a regular set, and a∗b∗c∗ strings whose block lengths are not all equal form a context-free set. The complement of that language is {a^n b^n c^n}, which is not context-free.

Q: 7(c). Can a language and its complement both be recognizable while the language is undecidable?
A: No. Alternate one step of a recognizer for the language with one step of a recognizer for its complement. Every string is on exactly one side, so one of them accepts and the procedure decides the language.

Q: 7(d). Do there exist a language and its complement that are both decidable?
A: Yes. E_DFA is decidable, and decidable languages are closed under complement.

Q: 7(e). Can a language be decidable while its complement is not?
A: No. Swap the decider's accept and reject answers. The new machine always halts and decides the complement.

Q: 8. Prove that every NTM has an equivalent deterministic TM, and that if the NTM runs in time t(n) ≥ n, the deterministic TM runs in time 2^O(t(n)).
A: **Search.** D reruns N on w along each list of choices, shortest first, and accepts as soon as one branch accepts, so D and N accept the same strings. Depth first can stall on an infinite branch. If every branch halts without accepting, D rejects. **Time.** With b choices a step, there are at most b^{t(n)+1} nodes and each rerun costs O(t(n)), which is 2^O(t(n)). Putting D's three tapes on one tape squares the time and leaves 2^O(t(n)).

Q: 9. Can a different Turing machine model recognize the same languages as a standard TM but have a different running time? Give an example and explain.
A: **NTM.** Yes. A nondeterministic TM recognizes the same languages, because a standard TM can search its branches breadth first. That turns time t(n) into 2^O(t(n)). No polynomial-time simulation is known, and one for polynomial-time NTMs would prove P = NP. **Multitape.** A multitape TM recognizes the same languages too. One tape simulates it in O(t^2(n)), which is only polynomially slower.

Q: 10. Replace move-left by stay, so δ: Q × Γ → Q × Γ × {R, S}, where S means the head stays. Prove or disprove that this is equivalent to a TM.
A: **Disprove.** Such a machine recognizes only regular languages, so it cannot recognize {0^n 1^n}, which a standard TM decides. The head never moves left, never rereads a cell it left, and sees only blanks past the input. **One cell.** Stay moves on one cell depend only on the state and that symbol, so they end in accept, reject or loop, or a right move into some q'. A DFA on M's states plus accept and reject sinks sends (q, a) to that outcome. It accepts in the accept sink and in every state whose blank run reaches q_acc, hence it accepts L(M). **Right only.** With moves {R} only, the DFA transition is the state part of δ(q, a).

Q: 11. Prove NP ⊆ PSPACE. Do not assume a class inclusion from class: give the reason.
A: Let an NTM decide A in time p(n) ≥ n. Each step visits at most one new cell, so every branch uses O(p(n)) space and A ∈ NSPACE(p(n)). Savitch gives NSPACE(f(n)) ⊆ SPACE(f(n)^2) for f(n) ≥ n. A squared polynomial is still a polynomial, so A ∈ PSPACE. Thus NP ⊆ PSPACE.

Q: 12(a). Prove P ⊆ NP. Do not assume a class inclusion from class: give the reason.
A: A deterministic TM is an NTM with one choice at each step. A polynomial-time decider is therefore a polynomial-time NTM, so its language is in NP.

Q: 12(b). Prove PSPACE = NPSPACE. Do not assume a class inclusion from class: give the reason.
A: A deterministic TM is an NTM, so PSPACE ⊆ NPSPACE. Savitch gives NSPACE(f(n)) ⊆ SPACE(f(n)^2) for f(n) ≥ n, and the square of a polynomial is a polynomial, so NPSPACE ⊆ PSPACE.

Q: 12(c). Prove PSPACE ⊆ EXPTIME. Do not assume a class inclusion from class: give the reason.
A: **Configurations.** Let deterministic M use space f(n) ≥ n. A configuration is a state, a head position, and the contents of those f(n) cells, so there are at most |Q| · f(n) · |Γ|^{f(n)} = 2^O(f(n)) of them. **Halt.** A repeated configuration would loop forever, so a decider halts within 2^O(f(n)) = 2^O(n^k) steps. Polynomial space is therefore inside EXPTIME.

Q: 13(a). Classify {w ∈ {0, 1}∗ : w contains 001 as a substring} as regular, context-free but not regular, or not context-free. Prove it.
A: Regular. States q0, q1, q2, q3 remember the matched amount ε, 0, 00, 001. From q0, 0 goes to q1 and 1 stays. From q1, 0 goes to q2 and 1 returns to q0. From q2, 0 stays and 1 goes to q3. From q3, 0 and 1 stay. Start at q0 and accept only q3.

Q: 13(b). Classify {0^m 1^n : m, n ≥ 0, m ≠ n} as regular, context-free but not regular, or not context-free. Prove it.
A: **PDA.** Context-free, not regular. From q0, ε pushes $ and goes to q1. q1 loops on 0, pushing A. ε goes to q2. q2 loops on 1, popping A. Reading 1 and popping $ goes to q3, which loops on 1 (more 1s). ε popping A goes to q4 (more 0s). Accept q3 and q4. **Pumping.** If this were regular, 0∗1∗ minus it would be {0^n 1^n}, which would be regular by closure under difference. Pumping 0^p 1^p makes y = 0^t, and xz has fewer 0s than 1s.

Q: 13(c). Classify {w # w^R : w ∈ {0, 1}∗} as regular, context-free but not regular, or not context-free. Prove it.
A: Context-free, not regular. Push $, push every symbol before #, switch state on #, pop a match for each later symbol, and pop $ to accept. Pump s = 0^p # 0^p. Then y = 0^t lies before the #, so xz = 0^{p-t} # 0^p is not in the language.

Q: 13(d). Classify {0^n # 1^n : n ≥ 0} as regular, context-free but not regular, or not context-free. Prove it.
A: Context-free, not regular. Use S → 0S1 or S → #, or push A on each 0, switch on #, and pop on each 1. Pump s = 0^p # 1^p: y = 0^t and xz has fewer 0s, so it is not regular. Context-free pumping does not rule it out: v = 0, x = #, and y = 1 still pumps inside the language.

Q: 14. Draw a PDA for {a^i b^j c^k : i, j, k ≥ 0 and i = j or j = k}. How is it classified?
A: **Branch i = j.** Start at q0. Both branches leave by ε, pushing $. On this branch, p1 loops on a, pushing X, then ε goes to p2. p2 loops on b, popping X, then ε pops $ and goes to p3. p3 loops on c and accepts. **Branch j = k.** r1 loops on a and ignores the stack, then ε goes to r2. r2 loops on b, pushing X, then ε goes to r3. r3 loops on c, popping X, then ε pops $ and goes to r4, which accepts. **Not regular.** The PDA shows the language is context-free. Pump s = a^p b^p, so y = a^t and xz = a^{p-t} b^p has i ≠ j and j ≠ k, with k = 0.

Q: 15. Are the regular languages closed under difference, A − B = {w : w ∈ A and w ∉ B}? Give a proof or a counterexample.
A: Yes. Let M_A = (Q_A, Σ, δ_A, q_A, F_A) and M_B = (Q_B, Σ, δ_B, q_B, F_B). Build the product DFA on Q_A × Q_B, start (q_A, q_B), accept states F_A × (Q_B minus F_B), and δ((r, s), a) = (δ_A(r, a), δ_B(s, a)). It accepts exactly when M_A accepts and M_B rejects.

Q: 16(a). Prove: if A ≤m B and A is not Turing-recognizable, then B is not Turing-recognizable.
A: Let f be computable and satisfy w ∈ A exactly when f(w) ∈ B. If R recognized B, then computing f(w) and accepting when R accepts f(w) would recognize A. That contradicts the hypothesis, so B is not recognizable.

Q: 16(b). Prove: if A ≤m B and B is decidable, then A is decidable.
A: If R decides B, compute f(w) and return R's answer. This always halts, and w ∈ A exactly when f(w) ∈ B, so it decides A. Equivalently, an undecidable A forces B to be undecidable.

Q: 16(c). Prove: if A ≤m B and B is Turing-recognizable, then A is Turing-recognizable.
A: Let R recognize B. On w, compute f(w) and accept if R accepts it. This accepts w exactly when w ∈ A, so A is recognizable.

Q: 16(d). Prove: A ≤m B if and only if the complement of A ≤m the complement of B.
A: The same computable f works: w is outside A exactly when f(w) is outside B. The other direction is that argument applied to the two complements.

Q: 16(e). Prove: if A ≤m B and B ≤m C, then A ≤m C.
A: If B ≤m C by a computable g, then g ∘ f is computable, and w ∈ A exactly when f(w) ∈ B exactly when g(f(w)) ∈ C.

Q: 17(a). Give the formal definition of a DFA.
A: A DFA is (Q, Σ, δ, q0, F) with δ: Q × Σ → Q. Every set in the tuple is finite.

Q: 17(b). Give the formal definition of an NFA.
A: An NFA has the same five parts (Q, Σ, δ, q0, F), but δ: Q × Σ_ε → P(Q). A move may read ε and may have several next states. Every set is finite.

Q: 17(c). Give the formal definition of a PDA.
A: A PDA is (Q, Σ, Γ, δ, q0, F) with δ: Q × Σ_ε × Γ_ε → P(Q × Γ_ε). Every set is finite.

Q: 17(d). Give the formal definition of a Turing machine.
A: A TM is (Q, Σ, Γ, δ, q0, q_acc, q_rej) with δ: Q × Γ → Q × Γ × {L, R}. Σ ⊆ Γ, the blank is in Γ but not in Σ, and q_acc ≠ q_rej. Every set is finite.

Q: 17(e). Give the formal definition of a multitape Turing machine.
A: A k-tape TM has the same parts as a TM, except δ: Q × Γ^k → Q × Γ^k × {L, R, S}^k. Each head moves left, right, or stays. Every set is finite.

Q: 17(f). Give the formal definition of a nondeterministic Turing machine.
A: An NTM has the same parts as a TM, except δ: Q × Γ → P(Q × Γ × {L, R}). One state and symbol may allow several moves. Every set is finite.

Q: 18(a). True or false: every NFA has an equivalent DFA.
A: True. The DFA states are the subsets of the NFA states, so both models recognize exactly the regular languages.

Q: 18(b). True or false: every regular language is context-free.
A: True. A DFA is a PDA that never uses its stack.

Q: 18(c). True or false: every context-free language is decidable.
A: True. In Chomsky normal form, a string of length n ≥ 1 has derivations of exactly 2n - 1 steps, so try them all. Whether the grammar produces ε is a separate finite check.

Q: 18(d). True or false: a CFL intersected with a regular language is context-free.
A: True. Pair PDA states with DFA states, start at (p0, q0), and accept on F_P × F_M. The stack runs the PDA. The DFA component moves only when an input symbol is read.

Q: 18(e). True or false: regular languages are closed under complement, intersection, concatenation, and star.
A: True. Swap accept and nonaccept states for complement. The product DFA gives intersection. NFA constructions give concatenation and Kleene star.

Q: 18(f). True or false: every subset of a regular language is regular.
A: False. {0^n 1^n} ⊆ {0, 1}∗, the big language is regular, and {0^n 1^n} is not.

Q: 18(g). True or false: a DPDA recognizes every context-free language.
A: False. {w w^R : w ∈ {0, 1}∗} is context-free, but a deterministic PDA cannot guess the middle.

Q: 18(h). True or false: a TM whose head may stay, with moves {L, R, S}, is equivalent to a TM.
A: True. Replace each stay by one move right and then one move left. The head returns to the same cell.

Q: 18(i). True or false: a PDA with two stacks is equivalent to a TM.
A: True. One stack stores the tape left of the head. The other stores the scanned cell and everything to its right, so pushing and popping moves the head. Conversely, a TM stores each stack on its own tape.

Q: 18(j). True or false: every t(n)-time k-head TM, with t(n) ≥ n, has an equivalent O(t^2(n))-time standard TM.
A: True. Mark each head on one tape. A step is two sweeps of the O(t(n)) used cells: read the k marks, then write and move them. The highest-ordered head wins a shared cell. t(n) steps cost O(t^2(n)).

Q: 18(k). True or false: if xz ∈ L(D) and yz ∉ L(D) for some z, then DFA D reaches different states on x and on y.
A: True. From one state, reading z ends in one state. That state cannot both accept and reject.

Q: 18(l). True or false: if a DFA reaches different states on x and on y, then some z puts exactly one of xz and yz in the language.
A: False. Over {0}, send q0 to q1 on 0 and loop q1 on 0, with both states accepting. Then ε and 0 reach different states, but the language is Σ∗, so every continuation of both is accepted.

Q: 18(m). True or false: A_TM is Turing-recognizable but not decidable.
A: True. The universal TM runs M on w and accepts if M accepts. If H decided A_TM, then D on input ⟨M⟩ would run H on ⟨M, ⟨M⟩⟩ and do the opposite, so D would accept ⟨D⟩ exactly when D does not accept ⟨D⟩.

Q: 18(n). True or false: A ≤m B implies B ≤m A as well.
A: False. {0} ≤m A_TM, but A_TM ≤m {0} would make A_TM decidable.

Q: 18(o). True or false: A ≤p B and B ∈ P imply A ∈ P.
A: True. Compute f(w), then run the polynomial-time decider for B. A polynomial of a polynomial is a polynomial.

Q: 18(p). True or false: if an NP-complete language is in P, then P = NP.
A: True. Every language in NP polynomial-time reduces to it, so every language in NP would be in P.

Q: 19(a). Is {⟨M⟩ : M is a TM with at most 10 states} decidable? Prove the undecidable case if it is not. Rice's theorem may be stated without rechecking semantic and nontrivial.
A: Decidable. Read ⟨M⟩ and count the states. The property is not semantic, so Rice's theorem does not apply.

Q: 19(b). Is {⟨M⟩ : M is a TM and L(M) is infinite} decidable? Prove the undecidable case if it is not.
A: Undecidable by Rice's theorem. It depends only on L(M). A TM that accepts every string is in, and a TM that rejects every string is out. Rice does not show that the language fails to be recognizable.

Q: 19(c). Is {⟨M⟩ : M is a TM that does not halt on any input} decidable? Prove the undecidable case if it is not.
A: **Not Rice.** Undecidable, and Rice's theorem does not apply. A TM that rejects everything and a TM that loops on everything both have language ∅, but only the second is in the set. **Reduction.** Map ⟨M, w⟩ to M' that on every x runs M on w and accepts. M' halts on nothing exactly when M does not halt on w, so the complement of HALT_TM ≤m this language. A decider here would decide HALT_TM.

Q: 19(d). Is {⟨M⟩ : M is a TM that accepts the string 001} decidable? Prove the undecidable case if it is not.
A: Undecidable by Rice's theorem. Accepting 001 depends only on L(M). A TM that accepts every string is in, and a TM that rejects every string is out.

Q: 20(a). Prove: if A is decidable, then the complement of A is decidable.
A: Let M decide A. On w, run M, reject if it accepts, and accept if it rejects. M always halts, so this machine always halts, and it accepts exactly the complement of A.

Q: 20(b). Prove: A is decidable if and only if A and its complement are both Turing-recognizable.
A: **Forward.** A decider recognizes A. By the complement construction, the complement is decidable, hence recognizable. **Reverse.** Let M1 recognize A and M2 recognize the complement. On w, run one step of each in turn. If M1 accepts, accept. If M2 accepts, reject. Every w is in exactly one of them, so the procedure halts, and it accepts exactly when w ∈ A.

Q: 21. Let 3COLOR be the undirected graphs whose vertices can be colored with three colors so that adjacent vertices differ. Prove 3COLOR ∈ SPACE(n).
A: Let m = O(n) be the number of vertices. Try each length-m base-3 string, one at a time, and give vertex i the color in digit i. Accept if some coloring puts different colors on the ends of every edge; otherwise reject. Store only the current coloring, O(m) cells, plus O(log n) for counters, and reuse that space. The machine uses O(n) space.

Q: 22(a). Give a language that is decidable but not context-free.
A: {a^n b^n c^n : n ≥ 0}. A TM compares the three block lengths, so it is decidable. The context-free pumping lemma shows it is not context-free.

Q: 22(b). Give a decidable language and its decider.
A: **A_DFA.** {⟨B, w⟩ : B is a DFA and B accepts w}. Simulate B on w and accept when the run ends in an accept state. **E_DFA.** {⟨A⟩ : A is a DFA and L(A) = ∅}. Mark the start, then every state with a transition from a marked state. Accept when no accept state is marked.

Q: 22(c). Give a language that is neither Turing-recognizable nor co-Turing-recognizable.
A: EQ_TM = {⟨M, N⟩ : L(M) = L(N)}. Neither EQ_TM nor its complement is Turing-recognizable.

Q: 22(d). Give a language in NP that is not known to be in P.
A: SAT, CLIQUE, and VERTEX-COVER. Each is NP-complete, so each is in NP, and none is known to be in P.

Q: 22(e). Give a language in P, with a proof.
A: PATH = {⟨G, s, t⟩ : G is a directed graph with a path from s to t}. Mark s, then keep marking every node entered by an edge from a marked node. After at most |V| rounds, each polynomial, accept exactly when t is marked.

Q: 22(f). Give two nonregular languages whose union is regular.
A: {0^n 1^n : n ≥ 0} and its complement. The first is nonregular, and regular languages are closed under complement, so the complement is nonregular too. Their union is {0, 1}∗, which is regular.
