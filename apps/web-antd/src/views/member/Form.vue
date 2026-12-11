<script lang="ts" setup>
import type { UploadDetail } from '#/components/Upload';

import { computed, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';

import { Button, Card, Form, Space } from 'ant-design-vue';

import { useVbenForm } from '#/adapter/form';
import { DirectUpload } from '#/components/Upload';

import { getDetail, getParentCandidates, postAdd, postEdit } from './api';

const route = useRoute();
const router = useRouter();

const id = ref<number>(0);
/** 编辑态（有 id） */
const isEdit = computed(() => id.value > 0);

/**
 * 头像：vben form 的 schema 放不下自定义上传组件，所以独立渲染在表单外，
 * 提交时手工合并进 payload。
 *   avatarPath —— 存库用的服务端相对路径
 *   avatarPreview —— 预览用的绝对 URL（老数据可能只存了相对路径）
 */
const avatarPath = ref<string>('');
const avatarPreview = ref<string>('');

function onAvatarUploaded(detail: UploadDetail | UploadDetail[]) {
  const d = Array.isArray(detail) ? detail[0] : detail;
  if (!d) return;
  avatarPath.value = d.fileName;
  avatarPreview.value = d.absfileName;
}

function clearAvatar() {
  avatarPath.value = '';
  avatarPreview.value = '';
}

onMounted(async () => {
  const queryId = Number(route.query.id ?? 0);
  id.value = Number.isNaN(queryId) ? 0 : queryId;
  if (id.value > 0) {
    const result: any = await getDetail(id.value);
    const values: Record<string, any> = { ...result };

    // 账户状态：后端把枚举序列化成字符串 "Active"/"Banned"，
    // 而 RadioGroup 的选项是数字 0/1 → 不转换的话编辑时会显示为未选中
    values.status = result.status === 'Banned' ? 1 : 0;

    // parentId 用 ApiSelect：把当前上级塞进候选，否则编辑时下拉显示成空白
    if (result.parentId) {
      values.parentId = result.parentId;
    }
    baseFormApi.setValues(values);

    // 头像回填：库里存的是服务端相对路径（如 /storage/uploads/x.png），
    // 预览需要绝对 URL → 用当前站点 origin 拼上
    if (result.avatar) {
      avatarPath.value = result.avatar;
      avatarPreview.value = toPreviewUrl(result.avatar);
    }
  }
});

/** 相对路径 → 可预览的绝对 URL（已是 http(s) 的保持原样） */
function toPreviewUrl(path: string): string {
  if (!path) return '';
  if (/^https?:\/\//i.test(path) || path.startsWith('data:')) return path;
  return `${window.location.origin}${path.startsWith('/') ? '' : '/'}${path}`;
}

const [BaseForm, baseFormApi] = useVbenForm({
  commonConfig: {
    colon: true,
    componentProps: {
      class: 'w-full',
    },
  },
  handleSubmit: onSubmit,
  layout: 'horizontal',
  schema: [
    {
      fieldName: 'username',
      component: 'Input',
      label: '用户名',
      rules: 'required',
      componentProps: {
        placeholder: '请输入用户名',
      },
      dependencies: {
        triggerFields: [],
        // 用户名是登录凭据，编辑时不允许改
        disabled: () => isEdit.value,
      },
    },
    {
      fieldName: 'password',
      component: 'Input',
      label: '密码',
      rules: 'required',
      componentProps: { placeholder: '请输入密码', type: 'password' },
      // 只在新增时出现；编辑请走「重置密码」
      dependencies: {
        triggerFields: [],
        if: () => !isEdit.value,
      },
    },
    {
      fieldName: 'name',
      component: 'Input',
      label: '名称',
      componentProps: { placeholder: '请输入名称' },
    },
    {
      fieldName: 'status',
      component: 'RadioGroup',
      label: '账户状态',
      defaultValue: 0,
      componentProps: {
        options: [
          { label: '正常', value: 0, key: '0' },
          { label: '封禁', value: 1, key: '1' },
        ],
      },
    },
    {
      fieldName: 'parentId',
      component: 'ApiSelect',
      label: '推荐人',
      componentProps: {
        placeholder: '输入用户名/名称搜索，留空表示无上级',
        allowClear: true,
        // 一次性拉候选，交给 antd Select 做本地过滤（ApiComponent 不支持远程搜索）
        api: getParentCandidates,
        filterOption: (input: string, option: any) =>
          String(option?.label ?? '')
            .toLowerCase()
            .includes(input.toLowerCase()),
        showSearch: true,
      },
      help: '可选。留空表示该会员为独立根节点，不挂在任何推荐人下。',
    },
    {
      fieldName: 'invitationCode',
      component: 'Input',
      label: '邀请码',
      componentProps: {
        placeholder: '保存后由系统自动随机生成',
      },
      dependencies: {
        triggerFields: [],
        // 新增时只读展示（后端生成）；编辑时可手工修正
        disabled: () => !isEdit.value,
      },
      help: '新增时系统自动随机生成（8 位）；编辑时可手工修正，留空保持原值。',
    },
  ],
  wrapperClass: 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3',
});

async function onSubmit(values: Record<string, any>) {
  const payload = {
    ...values,
    // 头像：用户上传了新图就用新路径，否则保持原值
    avatar: avatarPath.value || null,
    parentId: values.parentId ?? null,
  };

  // 编辑走 update，新增走 create
  await (isEdit.value
    ? postEdit({ ...payload, id: id.value })
    : postAdd(payload));

  // 保存成功后回列表（toast 由 axios 拦截器统一弹）
  router.push({ name: 'MemberList' });
}

function handleCancel() {
  router.push({ name: 'MemberList' });
}
</script>

<template>
  <Card :title="isEdit ? '编辑会员' : '添加会员'" style="margin: 10px">
    <!-- 头像：独立于 vben form 渲染（自定义上传组件进不了 schema） -->
    <Form layout="horizontal" :colon="true" style="margin-bottom: 16px">
      <Form.Item label="头像" :label-col="{ style: { width: '120px' } }">
        <div style="display: flex; gap: 16px; align-items: flex-start">
          <div
            style="
              flex-shrink: 0;
              width: 88px;
              height: 88px;
              overflow: hidden;
              border: 1px solid var(--ant-color-border);
              border-radius: 8px;
            "
          >
            <img
              v-if="avatarPreview"
              :src="avatarPreview"
              alt="头像"
              style="width: 100%; height: 100%; object-fit: cover"
            />
            <div
              v-else
              style="
                display: flex;
                align-items: center;
                justify-content: center;
                width: 100%;
                height: 100%;
                font-size: 12px;
                color: var(--ant-color-text-tertiary);
              "
            >
              暂无头像
            </div>
          </div>
          <div style="display: flex; flex-direction: column; gap: 8px">
            <DirectUpload
              v-model:value="avatarPath"
              type="image"
              @success="onAvatarUploaded"
            />
            <div style="font-size: 12px; color: var(--ant-color-text-tertiary)">
              支持 JPG、PNG、WebP 等图片格式
            </div>
            <Button v-if="avatarPreview" size="small" @click="clearAvatar">
              移除头像
            </Button>
          </div>
        </div>
      </Form.Item>
    </Form>

    <BaseForm />

    <div style="margin-top: 16px; text-align: right">
      <Space>
        <Button @click="handleCancel">取消</Button>
      </Space>
    </div>
  </Card>
</template>
