import { deleteInvite, getInvite, postInvite } from '../../server/invites';

export const onRequestGet = getInvite;
export const onRequestPost = postInvite;
export const onRequestDelete = deleteInvite;
