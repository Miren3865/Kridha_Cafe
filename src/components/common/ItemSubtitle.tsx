import React from 'react';
import { hasLocalName, useLang } from '../../i18n';

/** The line under an item's name: its description, or its English name while the name is shown in Gujarati or Hindi. */
export const ItemSubtitle: React.FC<{ item: { name: string; description?: string }; className: string }> = ({ item, className }) => {
  useLang();
  const local = hasLocalName(item.name);
  if (!item.description && !local) return null;
  return (
    <p key={local ? 'name' : 'description'} translate={local ? 'no' : undefined} className={className}>
      {local ? item.name : item.description}
    </p>
  );
};
