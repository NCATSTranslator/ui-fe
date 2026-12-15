import { useState } from 'react';
import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import QueryBar from './QueryBar';
import { AutocompleteItem, QueryItem } from '@/features/Query/types/querySubmission';
import { queryTypes } from '@/features/Query/utils/queryTypes';

// react-tooltip positions with ResizeObserver, which jsdom does not provide
vi.stubGlobal('ResizeObserver', class {
  observe() {}
  unobserve() {}
  disconnect() {}
});

// jsdom does not implement scrollIntoView, which arrow-key navigation of the list calls
Element.prototype.scrollIntoView = vi.fn();

const HINT_TEXT = 'Press enter again or click here to submit.';

const items: AutocompleteItem[] = [
  { id: 'MONDO:0005148', label: 'type 2 diabetes mellitus', isExact: true, score: 2, types: ['biolink:Disease'] },
  { id: 'MONDO:0005147', label: 'type 1 diabetes mellitus', isExact: false, score: 1, types: ['biolink:Disease'] },
];

interface HarnessProps {
  onSubmit: (item: QueryItem | null) => void;
  queryPending?: boolean;
  isLoading?: boolean;
}

const Harness = ({ onSubmit, queryPending = false, isLoading = false }: HarnessProps) => {
  const [queryItem, setQueryItem] = useState<QueryItem>({ type: queryTypes[0], node: null });
  const [value, setValue] = useState('diabetes');
  const [visibility, setVisibility] = useState(true);
  return (
    <>
      <QueryBar
        handleSubmission={onSubmit}
        handleChange={setValue}
        queryType={queryItem.type}
        queryItem={queryItem}
        value={value}
        autocompleteItems={items}
        autocompleteLoading={false}
        autocompleteQueryPending={queryPending}
        isLoading={isLoading}
        handleItemClick={(item) => {
          setValue(item.label);
          setQueryItem(prev => ({ ...prev, node: item }));
          setVisibility(false);
        }}
        autocompleteVisibility={visibility}
        setAutocompleteVisibility={setVisibility}
        onClearQueryItem={() => setQueryItem(prev => ({ ...prev, node: null }))}
      />
      <p>elsewhere</p>
    </>
  );
};

const pressEnterInInput = async () => {
  const user = userEvent.setup();
  await user.click(screen.getByRole('textbox'));
  await user.keyboard('{Enter}');
  return user;
};

describe('QueryBar enter key selection', () => {
  it('selects the top autocomplete item on enter without submitting', async () => {
    const onSubmit = vi.fn();
    render(<Harness onSubmit={onSubmit} />);

    await pressEnterInInput();

    expect(screen.getByRole('textbox')).toHaveValue(items[0].label);
    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Submit query' })).toHaveFocus();
    await waitFor(() => expect(screen.getByText(HINT_TEXT)).toBeInTheDocument());
  });

  it('submits the selected item on a second enter and hides the hint', async () => {
    const onSubmit = vi.fn();
    render(<Harness onSubmit={onSubmit} />);

    const user = await pressEnterInInput();
    await waitFor(() => expect(screen.getByText(HINT_TEXT)).toBeInTheDocument());
    await user.keyboard('{Enter}');

    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onSubmit.mock.calls[0][0].node).toEqual(items[0]);
    await waitFor(() => expect(screen.queryByText(HINT_TEXT)).not.toBeInTheDocument());
  });

  it('hides the hint when the user clicks elsewhere', async () => {
    const onSubmit = vi.fn();
    render(<Harness onSubmit={onSubmit} />);

    const user = await pressEnterInInput();
    await waitFor(() => expect(screen.getByText(HINT_TEXT)).toBeInTheDocument());
    await user.click(screen.getByText('elsewhere'));

    await waitFor(() => expect(screen.queryByText(HINT_TEXT)).not.toBeInTheDocument());
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('selects the arrow-highlighted item on enter', async () => {
    const onSubmit = vi.fn();
    render(<Harness onSubmit={onSubmit} />);

    const user = userEvent.setup();
    await user.click(screen.getByRole('textbox'));
    await user.keyboard('{ArrowDown}{ArrowDown}{Enter}');

    expect(screen.getByRole('textbox')).toHaveValue(items[1].label);
    expect(onSubmit).not.toHaveBeenCalled();
    await waitFor(() => expect(screen.getByText(HINT_TEXT)).toBeInTheDocument());
  });

  it('does not select from a list that has not caught up with the typed text', async () => {
    const onSubmit = vi.fn();
    render(<Harness onSubmit={onSubmit} queryPending />);

    await pressEnterInInput();

    expect(screen.getByRole('textbox')).toHaveValue('diabetes');
    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.queryByText(HINT_TEXT)).not.toBeInTheDocument();
  });

  it('ignores a held enter key', () => {
    const onSubmit = vi.fn();
    render(<Harness onSubmit={onSubmit} />);

    fireEvent.keyDown(screen.getByRole('textbox'), { key: 'Enter', repeat: true });

    expect(screen.getByRole('textbox')).toHaveValue('diabetes');
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('does not show the hint when the submit button is disabled', async () => {
    const onSubmit = vi.fn();
    render(<Harness onSubmit={onSubmit} isLoading />);

    await pressEnterInInput();

    expect(screen.getByRole('textbox')).toHaveValue(items[0].label);
    expect(screen.getByRole('button', { name: 'Submit query' })).not.toHaveFocus();
    expect(screen.queryByText(HINT_TEXT)).not.toBeInTheDocument();
  });
});
