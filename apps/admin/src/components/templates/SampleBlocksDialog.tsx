import { Link } from 'react-router'
import { Button, Modal } from '@cms/ui'
import type { SampleBlock, SwitchDesignReset } from '@/hooks/useTemplates'

interface SampleBlocksDialogProps {
  blocks: SampleBlock[]
  /** 정한 디자인이 새 템플릿 디자인으로 바뀐 블록 (T-374) */
  designReset?: SwitchDesignReset[]
  onClose: () => void
}

interface PageGroup {
  pageKey: string
  title: string
  blocks: SampleBlock[]
}

const byPage = (blocks: SampleBlock[]): PageGroup[] => {
  const groups = new Map<string, PageGroup>()
  for (const block of blocks) {
    const group = groups.get(block.page_key) ?? { pageKey: block.page_key, title: block.page_title, blocks: [] }
    group.blocks.push(block)
    groups.set(block.page_key, group)
  }
  return [...groups.values()]
}

/**
 * 템플릿을 적용한 뒤 아직 예시 내용이 남은 블록 (T-372, QA P1-03)
 * 예시 상호는 내 사업체 이름으로 바꿨지만 문장 · 연락처 · 사진은 예시 그대로라
 * 고칠 곳을 페이지별로 보여 주고 편집 화면으로 바로 보낸다.
 */
export const SampleBlocksDialog = ({ blocks, designReset = [], onClose }: SampleBlocksDialogProps) => {
  const groups = byPage(blocks)
  const open = blocks.length > 0 || designReset.length > 0
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={designReset.length > 0 ? '바꾼 뒤 확인할 것' : '예시 내용이 남은 블록'}
      size="lg"
    >
      {/* 정한 디자인이 바뀐 블록 (T-374) — 원본은 보관돼 롤백하면 돌아온다 */}
      {designReset.length > 0 && (
        <div className="mb-4 text-sm">
          <p className="font-semibold text-gray-900">디자인이 바뀐 블록 {designReset.length}개</p>
          <ul className="mt-1 divide-y divide-gray-100 rounded-md border border-gray-200">
            {designReset.map((r) => (
              <li key={r.section_id} className="px-3 py-2 text-gray-700">
                {r.page_title} · {r.label}
                <span className="block text-xs text-gray-500">
                  정한 칸 {r.total}개 중 {r.lost}개 — {r.message}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {blocks.length > 0 && (
        <p className="text-sm text-gray-600">
          새 템플릿의 예시 문장 · 연락처 · 사진이 {groups.length}개 페이지 블록 {blocks.length}곳에 남아 있어요. 예시
          상호는 내 사업체 이름으로 바꿨어요. 내 내용으로 고쳐 주세요.
        </p>
      )}
      <ul className="mt-4 max-h-96 space-y-4 overflow-y-auto">
        {groups.map((group) => (
          <li key={group.pageKey}>
            <p className="text-sm font-semibold text-gray-900">{group.title}</p>
            <ul className="mt-1 divide-y divide-gray-100 rounded-md border border-gray-200">
              {group.blocks.map((block) => (
                <li key={block.section_id} className="flex items-center justify-between px-3 py-2 text-sm">
                  <span className="text-gray-700">
                    {block.label}
                    <span className="ml-2 text-xs text-gray-400">예시 칸 {block.sample_count}개</span>
                  </span>
                  <Link
                    to={`/admin/pages/${encodeURIComponent(block.page_key)}/sections/${block.section_id}`}
                    className="text-blue-600 hover:underline"
                    onClick={onClose}
                  >
                    편집
                  </Link>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
      <p className="mt-4 text-xs text-gray-500">
        되돌리려면 7일 안에 템플릿 화면의 [이전 템플릿으로 롤백]을 눌러 주세요. 바꾸기 전 모습으로 돌아가요.
      </p>
      <div className="mt-6 flex justify-end">
        <Button variant="secondary" onClick={onClose}>
          나중에 할게요
        </Button>
      </div>
    </Modal>
  )
}
