import React, { useState } from "react";
import { db, doc, updateDoc } from "../firebase";
import { CreditCard, CheckCircle2, ShieldCheck, HelpCircle, ArrowRight, Loader2 } from "lucide-react";

interface StripeSimulationProps {
  userId: string;
  onPaymentSuccess: () => void;
  onCancel: () => void;
}

export default function StripeSimulation({ userId, onPaymentSuccess, onCancel }: StripeSimulationProps) {
  const [cardNumber, setCardNumber] = useState("");
  const [expiry, setExpiry] = useState("");
  const [cvc, setCvc] = useState("");
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  // Format Card Number (adds spaces every 4 digits)
  const handleCardNumberChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value.replace(/\D/g, "").substring(0, 16);
    const parts = val.match(/.{1,4}/g);
    setCardNumber(parts ? parts.join(" ") : val);
  };

  // Format Expiry Date (MM/YY)
  const handleExpiryChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value.replace(/\D/g, "").substring(0, 4);
    if (val.length >= 2) {
      setExpiry(`${val.substring(0, 2)}/${val.substring(2, 4)}`);
    } else {
      setExpiry(val);
    }
  };

  const handleCvcChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setCvc(e.target.value.replace(/\D/g, "").substring(0, 3));
  };

  const handlePay = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || cardNumber.length < 19 || expiry.length < 5 || cvc.length < 3) {
      alert("Veuillez remplir correctement toutes les coordonnées bancaires.");
      return;
    }

    setLoading(true);

    // Simulate standard 2 seconds checkout processing
    setTimeout(async () => {
      try {
        // Update user status in Firestore to 'en attente de validation'
        const userRef = doc(db, "users", userId);
        await updateDoc(userRef, {
          status: "en attente de validation",
          paymentDate: new Date().toISOString(),
          paymentAmount: "9.99 €"
        });

        setSuccess(true);
        setLoading(false);

        // Auto transition to success dashboard after 3 seconds
        setTimeout(() => {
          onPaymentSuccess();
        }, 3000);
      } catch (err) {
        console.error("Payment registration failed:", err);
        alert("Erreur lors de la validation du paiement. Veuillez réessayer.");
        setLoading(false);
      }
    }, 2500);
  };

  if (success) {
    return (
      <div className="w-full max-w-md bg-white rounded-2xl shadow-xl border border-slate-100 p-8 text-center animate-fade-in" id="payment-success-screen">
        <div className="inline-flex p-4 bg-emerald-50 rounded-full text-emerald-500 mb-6">
          <CheckCircle2 className="w-16 h-16 animate-bounce" />
        </div>
        <h2 className="text-2xl font-bold font-display text-slate-900">Paiement Réussi !</h2>
        <p className="text-sm text-slate-500 mt-2">
          Stripe a traité votre transaction de <span className="font-semibold text-slate-800">9.99 €</span> avec succès.
        </p>

        <div className="my-6 p-4 bg-slate-50 rounded-xl text-left border border-slate-100 space-y-2">
          <div className="flex justify-between text-xs">
            <span className="text-slate-400">Statut :</span>
            <span className="font-semibold text-emerald-600">Paiement validé</span>
          </div>
          <div className="flex justify-between text-xs">
            <span className="text-slate-400">Étape suivante :</span>
            <span className="font-semibold text-slate-700">En attente de validation admin</span>
          </div>
          <div className="flex justify-between text-xs">
            <span className="text-slate-400">Délai d'activation :</span>
            <span className="font-semibold text-slate-700">Manuel (très rapide)</span>
          </div>
        </div>

        <p className="text-xs text-slate-400">
          Redirection vers votre tableau de bord dans quelques secondes...
        </p>
      </div>
    );
  }

  return (
    <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-100 overflow-hidden" id="stripe-checkout-screen">
      {/* Stripe Header */}
      <div className="bg-gradient-to-r from-indigo-600 to-violet-700 p-6 text-white flex items-center justify-between">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-indigo-200">Abonnement Inspirations</span>
          <h2 className="text-xl font-bold font-display">9.99 € <span className="text-sm font-normal text-indigo-200">/ mois</span></h2>
        </div>
        <div className="flex flex-col items-end">
          <div className="flex items-center gap-1.5 px-2.5 py-1 bg-white/10 rounded-full backdrop-blur-sm text-[10px] font-semibold">
            <ShieldCheck className="w-3.5 h-3.5" /> SECURE STRIPE
          </div>
        </div>
      </div>

      {/* Main Payment Form */}
      <form onSubmit={handlePay} className="p-6 space-y-4" id="stripe-payment-form">
        {loading ? (
          <div className="py-12 flex flex-col items-center justify-center space-y-4" id="payment-processing-state">
            <Loader2 className="w-12 h-12 text-indigo-600 animate-spin" />
            <p className="text-sm font-semibold text-slate-700">Traitement de la transaction...</p>
            <p className="text-xs text-slate-400 text-center max-w-xs">
              Stripe sécurise l'échange. Veuillez ne pas fermer cette fenêtre.
            </p>
          </div>
        ) : (
          <>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-500">Nom complet sur la carte</label>
              <input
                id="stripe-name"
                type="text"
                required
                placeholder="Ex: Sophie Martin"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 text-sm"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-500">Numéro de carte bancaire</label>
              <div className="relative">
                <input
                  id="stripe-card-number"
                  type="text"
                  required
                  placeholder="4242 4242 4242 4242"
                  value={cardNumber}
                  onChange={handleCardNumberChange}
                  className="w-full pl-10 pr-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 text-sm"
                />
                <CreditCard className="w-4.5 h-4.5 text-slate-400 absolute left-3.5 top-3" />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-500">Date d'expiration</label>
                <input
                  id="stripe-expiry"
                  type="text"
                  required
                  placeholder="MM/AA"
                  value={expiry}
                  onChange={handleExpiryChange}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 text-sm text-center"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-500">Code CVC / CVV</label>
                <input
                  id="stripe-cvc"
                  type="text"
                  required
                  placeholder="123"
                  value={cvc}
                  onChange={handleCvcChange}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 text-sm text-center"
                />
              </div>
            </div>

            <div className="pt-2">
              <button
                id="stripe-pay-button"
                type="submit"
                className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-semibold py-3 px-4 rounded-xl shadow-lg transition-all duration-200 flex items-center justify-center gap-2 text-sm cursor-pointer"
              >
                Déclencher le paiement mensuel de 9.99 €
                <ArrowRight className="w-4 h-4" />
              </button>
              
              <button
                id="stripe-cancel-button"
                type="button"
                onClick={onCancel}
                className="w-full mt-2.5 text-xs text-slate-400 hover:text-slate-600 py-2 font-medium transition-colors"
              >
                Annuler et revenir en arrière
              </button>
            </div>

            {/* Test card notice */}
            <div className="pt-4 border-t border-slate-100 flex items-start gap-2 text-[10px] text-slate-400">
              <HelpCircle className="w-3.5 h-3.5 text-indigo-400 shrink-0 mt-0.5" />
              <p>
                Mode démo actif : vous pouvez saisir n'importe quel nom, n'importe quelle date future, et le numéro de carte de test standard <span className="font-semibold text-indigo-600">4242 4242 4242 4242</span> (CVC: 123).
              </p>
            </div>
          </>
        )}
      </form>
    </div>
  );
}
