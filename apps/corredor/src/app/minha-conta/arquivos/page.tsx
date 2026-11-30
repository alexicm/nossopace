import { requireAthlete } from "@/features/profile/data";
import { db } from "@/lib/server/db";
import { ArchiveManager, type Doc, type Folder } from "@/features/documents/ArchiveManager";

export const dynamic = "force-dynamic";

export default async function Arquivos() {
  const { identity } = await requireAthlete();
  const d = await db();
  const folders = await d.query<Folder>(`select slug, name from document_folders where athlete_id = $1 order by position`, [identity.athleteId]);
  const docs = await d.query<Doc>(
    `select doc.id, doc.name, doc.mime, doc.byte_size, doc.created_at::text created_at, doc.issued_at::text issued_at, doc.valid_until::text valid_until, f.slug folder
       from athlete_documents doc join document_folders f on f.id = doc.folder_id where doc.athlete_id = $1 and doc.deleted_at is null order by doc.created_at desc`, [identity.athleteId]);
  return (
    <div className="space-y-8">
      <div><p className="t-label">minha história</p><h1 className="t-h1">meus documentos.</h1></div>
      <p className="max-w-xl font-serif text-lg text-black/70">Guarde fotos de certificados, inscrições e números de peito. Só você vê. Fotos ou PDF de até 10 MB. Não precisa enviar RG nem exame médico.</p>
      <ArchiveManager folders={folders} docs={docs} />
    </div>
  );
}
