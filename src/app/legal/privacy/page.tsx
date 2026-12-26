import type { Metadata } from "next";

import { CONTACT_EMAIL } from "@/lib/sales";

export const metadata: Metadata = {
  title: "プライバシーポリシー | ケアマネAI",
};

/** 個人情報保護委員会Q&A（Q10-25）に沿った「外的環境の把握」。2026年12月に各社の公表内容と設定で確認 */
const FOREIGN_ENVIRONMENT = [
  { name: "Supabase", company: "アメリカ合衆国", server: "日本（東京）" },
  {
    name: "Vercel",
    company: "アメリカ合衆国",
    server:
      "処理は日本（東京）。アクセスの記録の保存先は同社が国を公表していないため特定できません（アメリカ合衆国の可能性があります）",
  },
  { name: "Resend", company: "アメリカ合衆国", server: "送信は日本（東京）。送信の記録はアメリカ合衆国" },
  {
    name: "Stripe",
    company: "アメリカ合衆国（日本での契約先は日本法人）",
    server: "同社の方針により、アメリカ合衆国・インド等に移転されることがあります",
  },
  {
    name: "Anthropic",
    company: "アメリカ合衆国",
    server:
      "保存はアメリカ合衆国。AIの処理を行う国は、同社が状況に応じて選ぶため特定できません（アメリカ合衆国等）",
  },
];

const SERVICES = [
  { name: "Supabase", use: "ログイン、データの保存" },
  { name: "Vercel", use: "サイトの配信、アクセス状況の集計" },
  { name: "Resend", use: "ログイン用メールの送信" },
  { name: "Stripe", use: "決済" },
  { name: "Anthropic", use: "経過記録の文章作成（記号に置き換えた後の文章のみ送信）" },
];

export default function PrivacyPage() {
  return (
    <>
      <h1>ケアマネAI プライバシーポリシー</h1>
      <p>ケアマネAI（以下「本サービス」）は、利用者の情報を次のとおり取り扱います。</p>

      <h2>1. 取得する情報</h2>
      <ul>
        <li>ログインに使うメールアドレス</li>
        <li>購入時のお名前とメールアドレス（決済代行のStripeから受け取り、ご利用開始のお知らせなどに使います）</li>
        <li>
          本サービスに入力された内容（アセスメントの選択結果・備考、経過記録の利用者表示名・訪問メモ・作成した文章、名前の辞書に登録した言葉、定型文、単位数の計算で保存した内容、利用者名の欄に入力されたイニシャル等）
        </li>
        <li>経過記録を作成した日時（1日の作成回数の上限の管理に使います）</li>
        <li>購入の記録（購入日、購入した機能）。クレジットカード番号は決済代行のStripeが取り扱い、本サービスは保持しません</li>
        <li>アクセスの記録（利用日時、ブラウザの種類など、障害対応に必要な範囲）</li>
        <li>
          紹介・体験版・無料ツール・ログイン・申し込みのページのアクセス状況（見たページ、どのサイトから来たか、国・地域・市区町村、端末やブラウザの種類、体験・申し込みのボタンが押された回数、体験版が使われた回数）。Vercelの機能で、個人を特定しない形で集計します。お名前・メールアドレス・入力された内容や、体験版で選んだ内容は含みません。ログイン後にアセスメントや経過記録を作成・表示する画面では集計しません
        </li>
      </ul>

      <h2>2. 利用目的</h2>
      <ul>
        <li>本サービスの提供、ログインの確認、購入された機能の提供</li>
        <li>お問い合わせへの対応、重要なお知らせの送付</li>
        <li>不具合の調査と改善</li>
        <li>紹介ページや申し込みの流れの改善</li>
      </ul>

      <h2>3. アセスメント機能で入力された内容の扱い</h2>
      <ul>
        <li>入力された内容は、外部のAIに送信しません</li>
        <li>保存されたアセスメントは、ご本人が削除するまで保管します。削除されたものは、約30日後に完全に消去します</li>
        <li>保存された内容は、ログインしたご本人だけが見られる設定にしています</li>
      </ul>

      <h2>4. 経過記録機能で入力された内容の扱い</h2>
      <ul>
        <li>文章の作成に、外部のAI（Anthropic社のサービス）を利用します</li>
        <li>
          AIに送る前に、利用者名・辞書に登録された名前・敬称付きの名前・病院名や施設名・地名・電話番号などを記号に置き換えます。人の名前らしい言葉が残っている場合は、送る前に確認画面を表示します
        </li>
        <li>
          ただし、すべての名前を自動で見つけられるわけではありません。家族は続柄、他事業所の方は役割で入力してください
        </li>
        <li>
          AIに送った文章（記号に置き換えた後のもの）は、Anthropic社の方針により、AIの学習には使われず、原則30日以内に削除されます。ただし、同社の利用規約違反の調査のため、最大2年間保存されることがあります
        </li>
        <li>
          作成した記録（利用者表示名・元のメモ・作成した文章）は、作成から30日を過ぎると、毎日の処理で自動的に完全消去します。利用者が削除した記録は、その場で完全に消去します
        </li>
        <li>
          書きかけのメモは、保存するかログアウトするまで、ご利用の端末のブラウザ内に残ります。共用の端末ではご注意ください
        </li>
        <li>名前の辞書・定型文・単位数の計算で保存した内容は、利用者が削除するまで保存されます</li>
        <li>本サービスは、入力された文章の内容をログ（動作の記録）に残しません</li>
      </ul>

      <h2>5. 外部サービスの利用</h2>
      <p>本サービスは、次の外部サービスを利用しています。これらのサービスのサーバーは日本国外にある場合があります。</p>
      <table className="mt-3 w-full border-collapse text-[15px]">
        <thead>
          <tr className="border-b border-zinc-300 text-left dark:border-zinc-700">
            <th className="py-2 pr-3 font-bold">サービス</th>
            <th className="py-2 font-bold">用途</th>
          </tr>
        </thead>
        <tbody>
          {SERVICES.map((service) => (
            <tr key={service.name} className="border-b border-zinc-200 dark:border-zinc-800">
              <td className="py-2 pr-3 align-top">{service.name}</td>
              <td className="py-2">{service.use}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <h2>6. 第三者への提供</h2>
      <p>法令に基づく場合を除き、ご本人の同意なく第三者に提供しません。</p>

      <h2>7. 安全管理</h2>
      <p>通信の暗号化、ログインした本人だけがデータを見られる設定など、必要な安全管理を行います。</p>
      <p>現在、データベースのバックアップは取っていません。削除したデータは復元できません。</p>
      <h3 className="mt-4 font-bold">外的環境の把握</h3>
      <p>
        外国（アメリカ合衆国等）の事業者のサービスを利用しているため、個人情報保護委員会が公表している各国の制度に関する情報を確認したうえで、上記の安全管理措置を講じています。各サービスの事業者の所在国と、データを保存するサーバーの国・地域は次のとおりです。
      </p>
      <table className="mt-3 w-full border-collapse text-[15px]">
        <thead>
          <tr className="border-b border-zinc-300 text-left dark:border-zinc-700">
            <th className="py-2 pr-3 font-bold">サービス</th>
            <th className="py-2 pr-3 font-bold">事業者の所在国</th>
            <th className="py-2 font-bold">データを保存するサーバーの国・地域</th>
          </tr>
        </thead>
        <tbody>
          {FOREIGN_ENVIRONMENT.map((row) => (
            <tr key={row.name} className="border-b border-zinc-200 dark:border-zinc-800">
              <td className="py-2 pr-3 align-top">{row.name}</td>
              <td className="py-2 pr-3 align-top">{row.company}</td>
              <td className="py-2 align-top">{row.server}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <h2>8. 開示・訂正・削除のご請求</h2>
      <p>ご本人の情報の開示、訂正、削除をご希望の場合は、下記の窓口までご連絡ください。</p>

      <h2>9. お問い合わせ窓口</h2>
      <p className="break-all">{CONTACT_EMAIL}</p>

      <h2>10. 改定</h2>
      <p>本ポリシーを変更する場合は、本サービス上でお知らせします。</p>

      <p className="mt-8">
        制定：2026年12月
        <br />
        2026年12月14日 改定
        <br />
        2026年12月20日 改定
        <br />
        2026年12月26日 改定
      </p>
    </>
  );
}
