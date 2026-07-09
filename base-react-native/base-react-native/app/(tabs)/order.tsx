import { Order } from "@/screens";
import { FormProvider, useForm } from "react-hook-form";

export default function TabTwoScreen() {
  const forms = useForm({ defaultValues: { status: "all" } });
  return (
    <FormProvider {...forms}>
      <Order />
    </FormProvider>
  );
}
