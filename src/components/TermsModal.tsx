import { useDialogFocus } from "../hooks/useDialogFocus";

export function TermsModal({ onAccept }: { onAccept: () => void }) {
  const dialogRef = useDialogFocus();
  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="terms-title" aria-describedby="terms-description">
      <div ref={dialogRef} className="modal-panel max-w-[560px] p-5 sm:p-7">
        <div className="micro-label mb-2">BEFORE YOU PLAY</div>
        <h2 id="terms-title" className="font-display text-2xl font-bold">DISCLAIMER & TERMS OF AGREEMENT</h2>
        <p id="terms-description" className="my-6 text-[13px] leading-6 text-white/60">
          This game was specifically engineered to play out of class and it is not suggested by the developer that you touch fish with this game in class. This is because of 2 reasons: 1. It is bad to touch fish in class (obviously); 2. This game requires controls with WASD and arrow keys. Any teacher with proper vision would be able to see you fishing from 50 kilometers away. So, play at your own risk. The developer is not responsible for any school punishment of a customer that is resulted from playing the game in class.
        </p>
        <button type="button" onClick={onAccept} className="primary-button w-full">I ACCEPT</button>
      </div>
    </div>
  );
}
